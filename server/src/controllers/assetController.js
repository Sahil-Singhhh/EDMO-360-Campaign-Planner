import { Campaign } from '../models/Campaign.js';
import { Asset } from '../models/Asset.js';
import {
  PLAN_STATUS,
  CAMPAIGN_STATUS,
  ASSET_TYPES,
  ASSET_STATUS,
  AUDIT_ACTIONS,
  CHANNELS,
} from '../constants/domain.js';
import { getTextGenerator } from '../services/textGenerator/index.js';
import { validateAssetCompliance } from '../services/complianceService.js';
import { recordAuditLog } from '../services/auditService.js';

async function syncCampaignStatusFromAssets(campaignId) {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign || campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) return;

  if (campaign.planStatus !== PLAN_STATUS.APPROVED) return;

  const assets = await Asset.find({ campaignId: campaign._id }).lean();
  const requiredAdChannels = campaign.selectedChannels || [];
  const hasAllAdCopies = requiredAdChannels.every((ch) =>
    assets.some((a) => a.type === ASSET_TYPES.AD_COPY && a.channel === ch)
  );
  const hasLandingPage = assets.some((a) => a.type === ASSET_TYPES.LANDING_PAGE);
  const hasRegistrationForm = assets.some((a) => a.type === ASSET_TYPES.REGISTRATION_FORM);
  const allExist = requiredAdChannels.length > 0 && hasAllAdCopies && hasLandingPage && hasRegistrationForm;
  const allApprovedAndCompliant =
    allExist && assets.every((a) => a.status === ASSET_STATUS.APPROVED && a.complianceResults?.isCompliant);

  if (allApprovedAndCompliant) {
    campaign.campaignStatus = CAMPAIGN_STATUS.READY_TO_LAUNCH;
  } else if (assets.length > 0) {
    campaign.campaignStatus = CAMPAIGN_STATUS.ASSETS_IN_REVIEW;
  } else {
    campaign.campaignStatus = CAMPAIGN_STATUS.PLAN_APPROVED;
  }

  await campaign.save();
}

export async function getCampaignAssets(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id).select('_id title planStatus campaignStatus selectedChannels');
    if (!campaign) {
      return res.status(404).json({ error: 'Not found', message: 'Campaign not found.' });
    }

    const assets = await Asset.find({ campaignId: campaign._id })
      .sort({ type: 1, channel: 1 })
      .populate('approvedBy', 'name email role')
      .populate('lastEditedBy', 'name email role');

    return res.status(200).json({ campaign, assets });
  } catch (err) {
    return next(err);
  }
}

export async function generateCampaignAssets(req, res, next) {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: 'Not found', message: 'Campaign not found.' });
    }

    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Cannot generate assets for an already launched campaign.',
      });
    }

    if (campaign.planStatus !== PLAN_STATUS.APPROVED) {
      return res.status(400).json({
        error: 'Plan not approved',
        message: 'Campaign plan must be approved before generating assets.',
      });
    }

    if (!campaign.selectedChannels || campaign.selectedChannels.length === 0) {
      return res.status(400).json({
        error: 'No channels selected',
        message: 'At least one channel must be selected to generate assets.',
      });
    }

    const generator = getTextGenerator();
    const createdAssets = [];

    // 1. Channel-specific Ad Copy for every selected channel
    for (const channel of campaign.selectedChannels) {
      const existing = await Asset.findOne({
        campaignId: campaign._id,
        type: ASSET_TYPES.AD_COPY,
        channel,
      });
      if (existing) {
        createdAssets.push(existing);
        continue;
      }

      const generated = await generator.generateAdCopy(campaign, channel);
      const draftDoc = new Asset({
        campaignId: campaign._id,
        type: ASSET_TYPES.AD_COPY,
        channel,
        title: `${CHANNELS[channel]?.label || channel} Ad Copy`,
        content: generated.content,
        generatedBy: generated.generatedBy,
        fallbackUsed: generated.fallbackUsed,
        generationNote: generated.generationNote,
        status: ASSET_STATUS.DRAFT,
      });
      const compliance = validateAssetCompliance(draftDoc);
      draftDoc.complianceResults = compliance;
      if (!compliance.isCompliant) {
        draftDoc.status = ASSET_STATUS.BLOCKED;
      }
      await draftDoc.save();
      createdAssets.push(draftDoc);

      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.ASSET_GENERATED,
        entityType: 'ASSET',
        entityId: draftDoc._id,
        metadata: {
          campaignId: String(campaign._id),
          type: draftDoc.type,
          channel,
          generatedBy: draftDoc.generatedBy,
          fallbackUsed: draftDoc.fallbackUsed,
          isCompliant: compliance.isCompliant,
        },
      });
    }

    // 2. Landing Page
    let landingPage = await Asset.findOne({
      campaignId: campaign._id,
      type: ASSET_TYPES.LANDING_PAGE,
    });
    if (!landingPage) {
      const generated = await generator.generateLandingPage(campaign);
      landingPage = new Asset({
        campaignId: campaign._id,
        type: ASSET_TYPES.LANDING_PAGE,
        channel: null,
        title: `${campaign.title} Landing Page`,
        content: generated.content,
        generatedBy: generated.generatedBy,
        fallbackUsed: generated.fallbackUsed,
        generationNote: generated.generationNote,
        status: ASSET_STATUS.DRAFT,
      });
      const compliance = validateAssetCompliance(landingPage);
      landingPage.complianceResults = compliance;
      if (!compliance.isCompliant) {
        landingPage.status = ASSET_STATUS.BLOCKED;
      }
      await landingPage.save();

      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.ASSET_GENERATED,
        entityType: 'ASSET',
        entityId: landingPage._id,
        metadata: {
          campaignId: String(campaign._id),
          type: landingPage.type,
          generatedBy: landingPage.generatedBy,
          fallbackUsed: landingPage.fallbackUsed,
          isCompliant: compliance.isCompliant,
        },
      });
    }
    createdAssets.push(landingPage);

    // 3. Registration Form
    let registrationForm = await Asset.findOne({
      campaignId: campaign._id,
      type: ASSET_TYPES.REGISTRATION_FORM,
    });
    if (!registrationForm) {
      const generated = await generator.generateRegistrationForm(campaign);
      registrationForm = new Asset({
        campaignId: campaign._id,
        type: ASSET_TYPES.REGISTRATION_FORM,
        channel: null,
        title: `${campaign.title} Registration Form`,
        content: generated.content,
        generatedBy: generated.generatedBy,
        fallbackUsed: generated.fallbackUsed,
        generationNote: generated.generationNote,
        status: ASSET_STATUS.DRAFT,
      });
      const compliance = validateAssetCompliance(registrationForm);
      registrationForm.complianceResults = compliance;
      if (!compliance.isCompliant) {
        registrationForm.status = ASSET_STATUS.BLOCKED;
      }
      await registrationForm.save();

      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.ASSET_GENERATED,
        entityType: 'ASSET',
        entityId: registrationForm._id,
        metadata: {
          campaignId: String(campaign._id),
          type: registrationForm.type,
          generatedBy: registrationForm.generatedBy,
          fallbackUsed: registrationForm.fallbackUsed,
          isCompliant: compliance.isCompliant,
        },
      });
    }
    createdAssets.push(registrationForm);

    await syncCampaignStatusFromAssets(campaign._id);

    const allAssets = await Asset.find({ campaignId: campaign._id }).sort({ type: 1, channel: 1 });
    return res.status(201).json({ assets: allAssets });
  } catch (err) {
    return next(err);
  }
}

export async function updateAsset(req, res, next) {
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ error: 'Not found', message: 'Asset not found.' });
    }

    const campaign = await Campaign.findById(asset.campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'Not found', message: 'Parent campaign not found.' });
    }
    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Assets belonging to a launched campaign cannot be edited.',
      });
    }

    const wasApproved = asset.status === ASSET_STATUS.APPROVED;

    if (req.validatedBody.title) {
      asset.title = req.validatedBody.title;
    }

    // Merge only content (ignore any frontend-supplied complianceResults or status!)
    asset.content = req.validatedBody.content;
    asset.markModified('content');

    // Update metadata lengths for convenience
    if (asset.type === ASSET_TYPES.AD_COPY && asset.content.metadata) {
      asset.content.metadata = {
        ...asset.content.metadata,
        headlineLength: String(asset.content.headline ?? '').trim().length,
        descriptionLength: String(asset.content.description ?? '').trim().length,
      };
    }

    // Revoke previous approval unconditionally on edit
    asset.approvedBy = null;
    asset.approvedAt = null;
    asset.lastEditedBy = req.user._id;
    asset.lastEditedAt = new Date();
    asset.revision = (asset.revision || 1) + 1;

    // Run independent backend compliance check
    const compliance = validateAssetCompliance(asset);
    asset.complianceResults = compliance;

    if (wasApproved) {
      asset.status = ASSET_STATUS.NEEDS_REVIEW;
    } else if (!compliance.isCompliant) {
      asset.status = ASSET_STATUS.BLOCKED;
    } else {
      asset.status = ASSET_STATUS.EDITED;
    }

    await asset.save();
    await syncCampaignStatusFromAssets(campaign._id);

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.ASSET_EDITED,
      entityType: 'ASSET',
      entityId: asset._id,
      metadata: {
        campaignId: String(campaign._id),
        type: asset.type,
        channel: asset.channel,
        approvalRevoked: wasApproved,
        newStatus: asset.status,
        revision: asset.revision,
        isCompliant: compliance.isCompliant,
      },
    });

    return res.status(200).json({ asset, approvalRevoked: wasApproved });
  } catch (err) {
    return next(err);
  }
}

export async function regenerateAsset(req, res, next) {
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ error: 'Not found', message: 'Asset not found.' });
    }

    const campaign = await Campaign.findById(asset.campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'Not found', message: 'Parent campaign not found.' });
    }
    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Assets belonging to a launched campaign cannot be regenerated.',
      });
    }

    const wasApproved = asset.status === ASSET_STATUS.APPROVED;
    const generator = getTextGenerator();

    let generated;
    if (asset.type === ASSET_TYPES.AD_COPY) {
      generated = await generator.generateAdCopy(campaign, asset.channel);
    } else if (asset.type === ASSET_TYPES.LANDING_PAGE) {
      generated = await generator.generateLandingPage(campaign);
    } else {
      generated = await generator.generateRegistrationForm(campaign);
    }

    asset.content = generated.content;
    asset.markModified('content');
    asset.generatedBy = generated.generatedBy;
    asset.fallbackUsed = generated.fallbackUsed;
    asset.generationNote = generated.generationNote;
    asset.approvedBy = null;
    asset.approvedAt = null;
    asset.revision = (asset.revision || 1) + 1;

    const compliance = validateAssetCompliance(asset);
    asset.complianceResults = compliance;
    asset.status = compliance.isCompliant
      ? (wasApproved ? ASSET_STATUS.NEEDS_REVIEW : ASSET_STATUS.DRAFT)
      : ASSET_STATUS.BLOCKED;

    await asset.save();
    await syncCampaignStatusFromAssets(campaign._id);

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.ASSET_REGENERATED,
      entityType: 'ASSET',
      entityId: asset._id,
      metadata: {
        campaignId: String(campaign._id),
        type: asset.type,
        channel: asset.channel,
        generatedBy: asset.generatedBy,
        fallbackUsed: asset.fallbackUsed,
        approvalRevoked: wasApproved,
        isCompliant: compliance.isCompliant,
      },
    });

    return res.status(200).json({ asset, approvalRevoked: wasApproved });
  } catch (err) {
    return next(err);
  }
}

export async function validateAsset(req, res, next) {
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ error: 'Not found', message: 'Asset not found.' });
    }

    const compliance = validateAssetCompliance(asset);
    asset.complianceResults = compliance;

    if (!compliance.isCompliant && asset.status !== ASSET_STATUS.BLOCKED) {
      asset.status = ASSET_STATUS.BLOCKED;
      asset.approvedBy = null;
      asset.approvedAt = null;
    } else if (compliance.isCompliant && asset.status === ASSET_STATUS.BLOCKED) {
      asset.status = ASSET_STATUS.NEEDS_REVIEW;
    }

    await asset.save();
    await syncCampaignStatusFromAssets(asset.campaignId);

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.COMPLIANCE_VALIDATED,
      entityType: 'ASSET',
      entityId: asset._id,
      metadata: {
        campaignId: String(asset.campaignId),
        type: asset.type,
        channel: asset.channel,
        isCompliant: compliance.isCompliant,
        failedCount: compliance.failedChecks.length,
        passedCount: compliance.passedChecks.length,
      },
    });

    return res.status(200).json({
      asset,
      complianceResults: compliance,
    });
  } catch (err) {
    return next(err);
  }
}

export async function approveAsset(req, res, next) {
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ error: 'Not found', message: 'Asset not found.' });
    }

    const campaign = await Campaign.findById(asset.campaignId);
    if (!campaign) {
      return res.status(404).json({ error: 'Not found', message: 'Parent campaign not found.' });
    }

    if (campaign.planStatus !== PLAN_STATUS.APPROVED) {
      return res.status(400).json({
        error: 'Plan not approved',
        message: 'Asset must belong to an approved campaign plan before approval.',
      });
    }

    if (campaign.campaignStatus === CAMPAIGN_STATUS.LAUNCHED) {
      return res.status(409).json({
        error: 'Campaign already launched',
        message: 'Assets belonging to a launched campaign are locked.',
      });
    }

    // ALWAYS revalidate independently on the server; never trust frontend status
    const compliance = validateAssetCompliance(asset);
    asset.complianceResults = compliance;

    if (!compliance.isCompliant) {
      asset.status = ASSET_STATUS.BLOCKED;
      asset.approvedBy = null;
      asset.approvedAt = null;
      await asset.save();
      await syncCampaignStatusFromAssets(campaign._id);

      await recordAuditLog({
        user: req.user,
        action: AUDIT_ACTIONS.ASSET_APPROVAL_REJECTED,
        entityType: 'ASSET',
        entityId: asset._id,
        metadata: {
          campaignId: String(campaign._id),
          type: asset.type,
          channel: asset.channel,
          errors: compliance.errors,
        },
      });

      return res.status(400).json({
        error: 'Compliance validation failed',
        message: 'Asset failed server-side compliance checks and cannot be approved.',
        complianceResults: compliance,
        asset,
      });
    }

    asset.status = ASSET_STATUS.APPROVED;
    asset.approvedBy = req.user._id;
    asset.approvedAt = new Date();
    await asset.save();
    await syncCampaignStatusFromAssets(campaign._id);

    await recordAuditLog({
      user: req.user,
      action: AUDIT_ACTIONS.ASSET_APPROVED,
      entityType: 'ASSET',
      entityId: asset._id,
      metadata: {
        campaignId: String(campaign._id),
        type: asset.type,
        channel: asset.channel,
        revision: asset.revision,
      },
    });

    return res.status(200).json({ asset, complianceResults: compliance });
  } catch (err) {
    return next(err);
  }
}

export async function listAllAssetsForCompliance(_req, res, next) {
  try {
    const assets = await Asset.find({})
      .sort({ updatedAt: -1 })
      .populate('campaignId', 'title program eventType campaignStatus planStatus')
      .populate('approvedBy', 'name email role')
      .lean();

    const summary = {
      total: assets.length,
      approved: assets.filter((a) => a.status === ASSET_STATUS.APPROVED).length,
      blocked: assets.filter((a) => a.status === ASSET_STATUS.BLOCKED).length,
      needsReview: assets.filter((a) => a.status === ASSET_STATUS.NEEDS_REVIEW).length,
      draftOrEdited: assets.filter(
        (a) => a.status === ASSET_STATUS.DRAFT || a.status === ASSET_STATUS.EDITED
      ).length,
    };

    return res.status(200).json({ assets, summary });
  } catch (err) {
    return next(err);
  }
}
