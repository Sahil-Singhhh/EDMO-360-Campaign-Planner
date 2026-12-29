import { Campaign } from '../models/Campaign.js';
import { Asset } from '../models/Asset.js';
import {
  PLAN_STATUS,
  CAMPAIGN_STATUS,
  AUDIT_ACTIONS,
  ASSET_STATUS,
} from '../constants/domain.js';
import {
  generateRecommendations,
  normalizeAndRecalculatePlan,
} from '../services/recommendationEngine.js';
import { recordAuditLog } from '../services/auditService.js';

export async function listCampaigns(req, res, next) {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && Object.values(CAMPAIGN_STATUS).includes(status)) {
      filter.campaignStatus = status;
    }
    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { program: { $regex: escaped, $options: 'i' } },
        { eventType: { $regex: escaped, $options: 'i' } },
      ];
    }

    const campaigns = await Campaign.find(filter)
      .sort({ createdAt: -1 })
      .populate('createdBy', 'name email role')
      .lean();

    const campaignIds = campaigns.map((c) => c._id);
    const assets = await Asset.find({ campaignId: { $in: campaignIds } })
      .select('campaignId status complianceResults.isCompliant')
      .lean();

    const assetStats = new Map();
    for (const a of assets) {
      const key = String(a.campaignId);
      if (!assetStats.has(key)) {
        assetStats.set(key, { total: 0, approved: 0, blocked: 0 });
      }
      const stat = assetStats.get(key);
      stat.total += 1;
      if (a.status === ASSET_STATUS.APPROVED) stat.approved += 1;
      if (a.status === ASSET_STATUS.BLOCKED) stat.blocked += 1;
    }

    const enriched = campaigns.map((c) => ({
      ...c,
      assetSummary: assetStats.get(String(c._id)) || { total: 0, approved: 0, blocked: 0 },
    }));

    return res.status(200).json({ campaigns: enriched });
  } catch (err) {
    return next(err);
  }
}

export async function createCampaign(req, res, next) {
  try {
    const data = req.validatedBody;
    const campaign = await Campaign.create({
      ...data,
      planStatus: PLAN_STATUS.DRAFT,
      campaignStatus: CAMPAIGN_STATUS.DRAFT,
      planSummary: {
        totalPaidBudget: data.paidBudget,
        allocatedPaidBudget: 0,
        remainingPaidBudget: data.paidBudget,
        selectedEstimatedRegistrations: 0,
        registrationGoal: data.registrationGoal,
        goalProgressPercent: 0,
        goalGap: data.registrationGoal,
        overAllocated: false,
      },
      createdBy: req.user._id,
      isDemoData: false,
    });

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.CAMPAIGN_CREATED,
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      metadata: {
        title: campaign.title,
        program: campaign.program,
        eventType: campaign.eventType,
        paidBudget: campaign.paidBudget,
        registrationGoal: campaign.registrationGoal,
      },
    });

    return res.status(201).json({ campaign });
  } catch (err) {
    return next(err);
  }
}

export async function getCampaignById(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('planApprovedBy', 'name email role')
      .populate('launchedBy', 'name email role');

    if (!campaign) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Campaign not found.',
      });
    }

    const assets = await Asset.find({ campaignId: campaign._id }).sort({ createdAt: 1 });
    return res.status(200).json({ campaign, assets });
  } catch (err) {
    return next(err);
  }
}

export async function updateCampaign(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Campaign not found.',
      });
    }

    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Launched campaigns are locked and cannot be modified.',
      });
    }

    const updates = req.validatedBody;
    const budgetChanged = updates.paidBudget !== undefined && updates.paidBudget !== campaign.paidBudget;
    const changedFields = Object.keys(updates);

    Object.assign(campaign, updates);

    if (budgetChanged && campaign.recommendations.length > 0) {
      const recalc = normalizeAndRecalculatePlan(campaign, campaign.recommendations);
      campaign.recommendations = recalc.recommendations;
      campaign.selectedChannels = recalc.selectedChannels;
      campaign.planSummary = recalc.summary;
    } else if (updates.registrationGoal !== undefined && campaign.recommendations.length > 0) {
      const recalc = normalizeAndRecalculatePlan(campaign, campaign.recommendations);
      campaign.planSummary = recalc.summary;
    }

    await campaign.save();

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.CAMPAIGN_EDITED,
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      metadata: { changedFields, budgetChanged, paidBudget: campaign.paidBudget },
    });

    if (budgetChanged) {
      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.BUDGET_CHANGED,
        entityType: 'CAMPAIGN',
        entityId: campaign._id,
        metadata: { newPaidBudget: campaign.paidBudget },
      });
    }

    return res.status(200).json({ campaign });
  } catch (err) {
    return next(err);
  }
}

export async function generateCampaignRecommendations(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Campaign not found.',
      });
    }

    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Cannot regenerate recommendations for a launched campaign.',
      });
    }

    const { recommendations, summary } = generateRecommendations(campaign);
    campaign.recommendations = recommendations;
    campaign.selectedChannels = recommendations.filter((r) => r.selected).map((r) => r.channel);
    campaign.planSummary = summary;
    campaign.planStatus = PLAN_STATUS.RECOMMENDED;
    campaign.planApprovedBy = null;
    campaign.planApprovedAt = null;
    if (campaign.campaignStatus !== CAMPAIGN_STATUS.DRAFT) {
      campaign.campaignStatus = CAMPAIGN_STATUS.DRAFT;
    }

    await campaign.save();

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.RECOMMENDATIONS_GENERATED,
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      metadata: {
        channelCount: recommendations.length,
        paidBudget: campaign.paidBudget,
        selectedEstimatedRegistrations: summary.selectedEstimatedRegistrations,
      },
    });

    return res.status(200).json({ campaign, recommendations, summary });
  } catch (err) {
    return next(err);
  }
}

export async function approveCampaignPlan(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Campaign not found.',
      });
    }

    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Cannot modify or re-approve a launched campaign plan.',
      });
    }

    const previousBudgets = Object.fromEntries(
      (campaign.recommendations || []).map((r) => [r.channel, { budget: r.budget, selected: r.selected }])
    );

    // Independently recalculate everything on the backend
    const { recommendations, selectedChannels, summary } = normalizeAndRecalculatePlan(
      campaign,
      req.validatedBody.recommendations
    );

    if (selectedChannels.length === 0) {
      return res.status(400).json({
        error: 'No channels selected',
        message: 'Please select at least one campaign channel before approving the plan.',
      });
    }

    if (summary.overAllocated) {
      return res.status(400).json({
        error: 'Budget over-allocated',
        message: `Selected paid channel budgets ($${summary.allocatedPaidBudget.toLocaleString()}) exceed the brief's paid budget ($${summary.totalPaidBudget.toLocaleString()}).`,
        summary,
      });
    }

    // Detect granular changes for audit trail
    const budgetDiffs = [];
    const selectionDiffs = [];
    for (const rec of recommendations) {
      const prev = previousBudgets[rec.channel];
      if (!prev || prev.budget !== rec.budget) {
        budgetDiffs.push({ channel: rec.channel, from: prev?.budget ?? 0, to: rec.budget });
      }
      if (!prev || prev.selected !== rec.selected) {
        selectionDiffs.push({ channel: rec.channel, selected: rec.selected });
      }
    }

    campaign.recommendations = recommendations;
    campaign.selectedChannels = selectedChannels;
    campaign.planSummary = summary;
    campaign.planStatus = PLAN_STATUS.APPROVED;
    campaign.planApprovedBy = req.user._id;
    campaign.planApprovedAt = new Date();
    if (campaign.campaignStatus === CAMPAIGN_STATUS.DRAFT) {
      campaign.campaignStatus = CAMPAIGN_STATUS.PLAN_APPROVED;
    }

    await campaign.save();

    if (budgetDiffs.length > 0) {
      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.BUDGET_CHANGED,
        entityType: 'CAMPAIGN',
        entityId: campaign._id,
        metadata: { diffs: budgetDiffs },
      });
    }

    if (selectionDiffs.length > 0) {
      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.CHANNEL_SELECTED,
        entityType: 'CAMPAIGN',
        entityId: campaign._id,
        metadata: { selectedChannels, diffs: selectionDiffs },
      });
    }

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.PLAN_APPROVED,
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      metadata: {
        selectedChannels,
        allocatedPaidBudget: summary.allocatedPaidBudget,
        selectedEstimatedRegistrations: summary.selectedEstimatedRegistrations,
        goalProgressPercent: summary.goalProgressPercent,
      },
    });

    return res.status(200).json({ campaign, summary });
  } catch (err) {
    return next(err);
  }
}
