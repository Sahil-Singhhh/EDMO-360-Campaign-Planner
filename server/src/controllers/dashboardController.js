import { Campaign } from '../models/Campaign.js';
import { Asset } from '../models/Asset.js';
import { AuditLog } from '../models/AuditLog.js';
import { LaunchRecord } from '../models/LaunchRecord.js';
import { CAMPAIGN_STATUS, ASSET_STATUS, CHANNELS } from '../constants/domain.js';
import { getGeneratorStatus } from '../services/textGenerator/index.js';

export async function getDashboardStats(_req, res, next) {
  try {
    const [campaigns, assets, recentActivity, launchRecords] = await Promise.all([
      Campaign.find({}).sort({ createdAt: -1 }).lean(),
      Asset.find({}).select('campaignId status type channel complianceResults.isCompliant').lean(),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(10).lean(),
      LaunchRecord.find({}).sort({ launchedAt: -1 }).limit(5).lean(),
    ]);

    const totalCampaigns = campaigns.length;
    const activeCampaigns = campaigns.filter((c) => c.campaignStatus === CAMPAIGN_STATUS.LAUNCHED).length;
    const draftCampaigns = campaigns.filter((c) => c.campaignStatus === CAMPAIGN_STATUS.DRAFT).length;
    const pendingAssetApprovals = assets.filter((a) => a.status !== ASSET_STATUS.APPROVED).length;
    const blockedAssets = assets.filter((a) => a.status === ASSET_STATUS.BLOCKED).length;
    const hasDemoData = campaigns.some((c) => c.isDemoData);

    let totalAllocatedBudget = 0;
    let totalEstimatedRegistrations = 0;
    const channelTotals = {};
    const statusTotals = {};

    for (const c of campaigns) {
      statusTotals[c.campaignStatus] = (statusTotals[c.campaignStatus] || 0) + 1;
      totalAllocatedBudget += Number(c.planSummary?.allocatedPaidBudget ?? c.paidBudget ?? 0);
      totalEstimatedRegistrations += Number(c.planSummary?.selectedEstimatedRegistrations ?? 0);

      for (const rec of c.recommendations || []) {
        if (!rec.selected) continue;
        if (!channelTotals[rec.channel]) {
          channelTotals[rec.channel] = {
            channel: rec.channel,
            label: CHANNELS[rec.channel]?.label || rec.channel,
            classification: rec.classification,
            budget: 0,
            estimatedRegistrations: 0,
            campaignCount: 0,
          };
        }
        channelTotals[rec.channel].budget += Number(rec.budget || 0);
        channelTotals[rec.channel].estimatedRegistrations += Number(rec.estimatedRegistrations || 0);
        channelTotals[rec.channel].campaignCount += 1;
      }
    }

    const budgetByCampaign = campaigns.slice(0, 6).map((c) => ({
      id: c._id,
      name: c.title.length > 22 ? `${c.title.slice(0, 22)}...` : c.title,
      paidBudget: c.paidBudget,
      allocated: c.planSummary?.allocatedPaidBudget ?? 0,
      estimatedRegistrations: c.planSummary?.selectedEstimatedRegistrations ?? 0,
      status: c.campaignStatus,
      isDemoData: Boolean(c.isDemoData),
    }));

    const statusDistribution = Object.entries(statusTotals).map(([status, count]) => ({
      status,
      count,
    }));

    const channelDistribution = Object.values(channelTotals);

    const recentCampaigns = campaigns.slice(0, 6).map((c) => {
      const cAssets = assets.filter((a) => String(a.campaignId) === String(c._id));
      const approvedCount = cAssets.filter((a) => a.status === ASSET_STATUS.APPROVED).length;
      return {
        _id: c._id,
        title: c.title,
        program: c.program,
        eventType: c.eventType,
        eventDate: c.eventDate,
        paidBudget: c.paidBudget,
        allocatedPaidBudget: c.planSummary?.allocatedPaidBudget ?? 0,
        estimatedRegistrations: c.planSummary?.selectedEstimatedRegistrations ?? 0,
        registrationGoal: c.registrationGoal,
        planStatus: c.planStatus,
        campaignStatus: c.campaignStatus,
        selectedChannels: c.selectedChannels,
        totalAssets: cAssets.length,
        approvedAssets: approvedCount,
        isDemoData: Boolean(c.isDemoData),
        updatedAt: c.updatedAt,
      };
    });

    return res.status(200).json({
      stats: {
        totalCampaigns,
        activeCampaigns,
        draftCampaigns,
        pendingApprovals: pendingAssetApprovals,
        blockedAssets,
        totalAllocatedBudget,
        totalEstimatedRegistrations,
        hasDemoData,
      },
      charts: {
        budgetByCampaign,
        channelDistribution,
        statusDistribution,
      },
      recentCampaigns,
      recentlyLaunched: launchRecords,
      recentActivity,
      generatorStatus: getGeneratorStatus(),
    });
  } catch (err) {
    return next(err);
  }
}
