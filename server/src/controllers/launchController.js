import { Campaign } from '../models/Campaign.js';
import { Asset } from '../models/Asset.js';
import { LaunchRecord } from '../models/LaunchRecord.js';
import {
  PLAN_STATUS,
  CAMPAIGN_STATUS,
  ASSET_TYPES,
  ASSET_STATUS,
  AUDIT_ACTIONS,
} from '../constants/domain.js';
import { validateAssetCompliance } from '../services/complianceService.js';
import { recordAuditLog } from '../services/auditService.js';

export async function launchCampaign(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Not found', message: 'Campaign not found.' });
    }

    // Prevent duplicate launches
    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Already launched',
        message: 'This campaign has already been launched. Duplicate launches are blocked.',
      });
    }

    if (campaign.planStatus !== PLAN_STATUS.APPROVED) {
      return res.status(400).json({
        error: 'Plan not approved',
        message: 'Campaign plan must be approved before launching.',
      });
    }

    if (!Array.isArray(campaign.selectedChannels) || campaign.selectedChannels.length === 0) {
      return res.status(400).json({
        error: 'No channels selected',
        message: 'At least one campaign channel must be selected before launching.',
      });
    }

    const assets = await Asset.find({ campaignId: campaign._id });
    if (assets.length === 0) {
      return res.status(400).json({
        error: 'Missing assets',
        message: 'No assets exist for this campaign. Generate and approve all required assets first.',
      });
    }

    // Verify required assets exist
    const missing = [];
    for (const ch of campaign.selectedChannels) {
      const found = assets.find((a) => a.type === ASSET_TYPES.AD_COPY && a.channel === ch);
      if (!found) missing.push(`Ad copy for channel "${ch}"`);
    }
    if (!assets.find((a) => a.type === ASSET_TYPES.LANDING_PAGE)) {
      missing.push('Landing page');
    }
    if (!assets.find((a) => a.type === ASSET_TYPES.REGISTRATION_FORM)) {
      missing.push('Registration form');
    }
    if (missing.length > 0) {
      return res.status(400).json({
        error: 'Missing required assets',
        message: `Missing required asset(s): ${missing.join(', ')}.`,
        missingAssets: missing,
      });
    }

    // Verify EVERY asset is approved AND still passes fresh backend compliance validation
    const unapprovedAssets = assets.filter((a) => a.status !== ASSET_STATUS.APPROVED);
    if (unapprovedAssets.length > 0) {
      return res.status(400).json({
        error: 'Unapproved assets',
        message: `All required assets must be approved before launching (${unapprovedAssets.length} pending).`,
        unapprovedAssets: unapprovedAssets.map((a) => ({
          id: a._id,
          title: a.title,
          status: a.status,
        })),
      });
    }

    const complianceFailures = [];
    for (const asset of assets) {
      const check = validateAssetCompliance(asset);
      asset.complianceResults = check;
      if (!check.isCompliant) {
        asset.status = ASSET_STATUS.BLOCKED;
        asset.approvedBy = null;
        asset.approvedAt = null;
        await asset.save();
        complianceFailures.push({
          id: asset._id,
          title: asset.title,
          errors: check.errors,
        });
      }
    }

    if (complianceFailures.length > 0) {
      campaign.campaignStatus = CAMPAIGN_STATUS.ASSETS_IN_REVIEW;
      await campaign.save();
      return res.status(400).json({
        error: 'Compliance check failed',
        message: 'One or more assets no longer pass server-side compliance validation. Launch halted.',
        complianceFailures,
      });
    }

    const launchTime = new Date();

    // Atomic conditional update to guard against concurrent duplicate launch requests
    const updatedCampaign = await Campaign.findOneAndUpdate(
      { _id: campaign._id, campaignStatus: { $ne: CAMPAIGN_STATUS.LAUNCHED } },
      {
        $set: {
          campaignStatus: CAMPAIGN_STATUS.LAUNCHED,
          launchedAt: launchTime,
          launchedBy: req.user._id,
        },
      },
      { new: true }
    );

    if (!updatedCampaign) {
      return res.status(409).json({
        error: 'Already launched',
        message: 'This campaign was already launched concurrently.',
      });
    }

    let launchRecord;
    try {
      launchRecord = await LaunchRecord.create({
        campaignId: campaign._id,
        campaignTitle: campaign.title,
        program: campaign.program,
        eventType: campaign.eventType,
        eventDate: campaign.eventDate,
        selectedChannels: campaign.selectedChannels,
        allocatedPaidBudget: campaign.planSummary?.allocatedPaidBudget ?? 0,
        estimatedRegistrations: campaign.planSummary?.selectedEstimatedRegistrations ?? 0,
        approvedAssetCount: assets.length,
        launchedAssets: assets.map((a) => ({
          assetId: a._id,
          type: a.type,
          channel: a.channel,
          title: a.title,
          generatedBy: a.generatedBy,
        })),
        simulated: true,
        launchedBy: req.user._id,
        launchedByEmail: req.user.email,
        launchedAt: launchTime,
        isDemoData: Boolean(campaign.isDemoData),
      });
    } catch (err) {
      // Safe rollback if LaunchRecord creation fails
      await Campaign.findByIdAndUpdate(campaign._id, {
        $set: {
          campaignStatus: CAMPAIGN_STATUS.READY_TO_LAUNCH,
          launchedAt: null,
          launchedBy: null,
        },
      });
      throw err;
    }

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.LAUNCH_CONFIRMED,
      entityType: 'CAMPAIGN',
      entityId: campaign._id,
      metadata: {
        campaignTitle: campaign.title,
        selectedChannels: campaign.selectedChannels,
        allocatedPaidBudget: campaign.planSummary?.allocatedPaidBudget ?? 0,
        approvedAssetCount: assets.length,
      },
    });

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.CAMPAIGN_LAUNCHED,
      entityType: 'LAUNCH',
      entityId: launchRecord._id,
      metadata: {
        campaignId: String(campaign._id),
        campaignTitle: campaign.title,
        selectedChannels: campaign.selectedChannels,
        estimatedRegistrations: launchRecord.estimatedRegistrations,
        simulated: true,
      },
    });

    return res.status(200).json({
      campaign: updatedCampaign,
      launchRecord,
      message: 'Simulated campaign launch completed successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function listLaunchHistory(_req, res, next) {
  try {
    const launches = await LaunchRecord.find({})
      .sort({ launchedAt: -1 })
      .populate('launchedBy', 'name email role')
      .lean();

    return res.status(200).json({ launches });
  } catch (err) {
    return next(err);
  }
}
