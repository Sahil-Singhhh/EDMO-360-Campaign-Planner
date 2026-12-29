import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Campaign } from '../models/Campaign.js';
import { Asset } from '../models/Asset.js';
import { LaunchRecord } from '../models/LaunchRecord.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  ROLES,
  PLAN_STATUS,
  CAMPAIGN_STATUS,
  ASSET_TYPES,
  ASSET_STATUS,
  AUDIT_ACTIONS,
  CHANNELS,
} from '../constants/domain.js';
import { generateRecommendations } from '../services/recommendationEngine.js';
import { TemplateGenerator } from '../services/textGenerator/TemplateGenerator.js';
import { validateAssetCompliance } from '../services/complianceService.js';

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Connected#Edmo2026!';

async function upsertUser({ name, email, role, department }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log(`[Seed] User already exists: ${email} (${existing.role})`);
    return existing;
  }
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const created = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role,
    department,
  });
  console.log(`[Seed] Created user: ${email} (${role})`);
  return created;
}

async function seedDemoCampaigns(marketingUser) {
  const existingCount = await Campaign.countDocuments({});
  if (existingCount > 0) {
    console.log(`[Seed] ${existingCount} campaign(s) already present; skipping demo campaign creation.`);
    return;
  }

  const generator = new TemplateGenerator();

  // 1. LAUNCHED demo campaign: Online MBA Executive Webinar
  const mbaData = {
    title: 'Online MBA Executive Webinar',
    eventType: 'Webinar',
    program: 'Online MBA',
    eventDate: '2027-01-14',
    eventTime: '18:00',
    timezone: 'America/New_York',
    audience: 'Working Professionals',
    registrationGoal: 180,
    paidBudget: 4000,
    description: 'Interactive faculty walkthrough of the flexible Online MBA curriculum, leadership labs, and admissions timeline.',
    registrationUrl: 'https://connected.example.edu/events/online-mba-webinar',
    additionalInstructions: 'Highlight flexible evening schedule and live Q&A with faculty directors.',
    createdBy: marketingUser._id,
    isDemoData: true,
  };
  const mbaRecs = generateRecommendations(mbaData);
  const mbaCampaign = await Campaign.create({
    ...mbaData,
    recommendations: mbaRecs.recommendations,
    selectedChannels: mbaRecs.recommendations.filter((r) => r.selected).map((r) => r.channel),
    planSummary: mbaRecs.summary,
    planStatus: PLAN_STATUS.APPROVED,
    planApprovedBy: marketingUser._id,
    planApprovedAt: new Date(Date.now() - 1000 * 60 * 60 * 72),
    campaignStatus: CAMPAIGN_STATUS.LAUNCHED,
    launchedBy: marketingUser._id,
    launchedAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
  });

  const mbaAssets = [];
  for (const ch of mbaCampaign.selectedChannels) {
    const gen = await generator.generateAdCopy(mbaCampaign, ch);
    const doc = new Asset({
      campaignId: mbaCampaign._id,
      type: ASSET_TYPES.AD_COPY,
      channel: ch,
      title: `${CHANNELS[ch].label} Ad Copy`,
      content: gen.content,
      generatedBy: gen.generatedBy,
      generationNote: gen.generationNote,
      status: ASSET_STATUS.APPROVED,
      approvedBy: marketingUser._id,
      approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 36),
    });
    doc.complianceResults = validateAssetCompliance(doc);
    await doc.save();
    mbaAssets.push(doc);
  }
  const mbaLpGen = await generator.generateLandingPage(mbaCampaign);
  const mbaLp = new Asset({
    campaignId: mbaCampaign._id,
    type: ASSET_TYPES.LANDING_PAGE,
    channel: null,
    title: `${mbaCampaign.title} Landing Page`,
    content: mbaLpGen.content,
    generatedBy: mbaLpGen.generatedBy,
    generationNote: mbaLpGen.generationNote,
    status: ASSET_STATUS.APPROVED,
    approvedBy: marketingUser._id,
    approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 36),
  });
  mbaLp.complianceResults = validateAssetCompliance(mbaLp);
  await mbaLp.save();
  mbaAssets.push(mbaLp);

  const mbaFormGen = await generator.generateRegistrationForm(mbaCampaign);
  const mbaForm = new Asset({
    campaignId: mbaCampaign._id,
    type: ASSET_TYPES.REGISTRATION_FORM,
    channel: null,
    title: `${mbaCampaign.title} Registration Form`,
    content: mbaFormGen.content,
    generatedBy: mbaFormGen.generatedBy,
    generationNote: mbaFormGen.generationNote,
    status: ASSET_STATUS.APPROVED,
    approvedBy: marketingUser._id,
    approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 36),
  });
  mbaForm.complianceResults = validateAssetCompliance(mbaForm);
  await mbaForm.save();
  mbaAssets.push(mbaForm);

  const mbaLaunch = await LaunchRecord.create({
    campaignId: mbaCampaign._id,
    campaignTitle: mbaCampaign.title,
    program: mbaCampaign.program,
    eventType: mbaCampaign.eventType,
    eventDate: mbaCampaign.eventDate,
    selectedChannels: mbaCampaign.selectedChannels,
    allocatedPaidBudget: mbaCampaign.planSummary.allocatedPaidBudget,
    estimatedRegistrations: mbaCampaign.planSummary.selectedEstimatedRegistrations,
    approvedAssetCount: mbaAssets.length,
    launchedAssets: mbaAssets.map((a) => ({
      assetId: a._id,
      type: a.type,
      channel: a.channel,
      title: a.title,
      generatedBy: a.generatedBy,
    })),
    simulated: true,
    launchedBy: marketingUser._id,
    launchedByEmail: marketingUser.email,
    launchedAt: mbaCampaign.launchedAt,
    isDemoData: true,
  });

  // 2. ASSETS_IN_REVIEW demo campaign: Data Science Info Session (includes 1 blocked example for Compliance Center!)
  const dsData = {
    title: 'Data Science Virtual Info Session',
    eventType: 'Virtual Information Session',
    program: 'Data Science',
    eventDate: '2027-02-05',
    eventTime: '17:30',
    timezone: 'America/New_York',
    audience: 'Career Changers',
    registrationGoal: 140,
    paidBudget: 3000,
    description: 'Explore applied machine learning projects, capstone mentoring, and prerequisite pathways.',
    registrationUrl: 'https://connected.example.edu/events/data-science-info-session',
    createdBy: marketingUser._id,
    isDemoData: true,
  };
  const dsRecs = generateRecommendations(dsData);
  const dsSelected = dsRecs.recommendations.map((r) => ({
    ...r,
    selected: ['google_search', 'meta', 'retargeting', 'email'].includes(r.channel),
  }));
  const dsSelectedKeys = dsSelected.filter((r) => r.selected).map((r) => r.channel);
  const dsCampaign = await Campaign.create({
    ...dsData,
    recommendations: dsSelected,
    selectedChannels: dsSelectedKeys,
    planSummary: {
      totalPaidBudget: 3000,
      allocatedPaidBudget: dsSelected
        .filter((r) => r.selected && r.classification === 'PAID')
        .reduce((s, r) => s + r.budget, 0),
      remainingPaidBudget:
        3000 -
        dsSelected
          .filter((r) => r.selected && r.classification === 'PAID')
          .reduce((s, r) => s + r.budget, 0),
      selectedEstimatedRegistrations: dsSelected
        .filter((r) => r.selected)
        .reduce((s, r) => s + r.estimatedRegistrations, 0),
      registrationGoal: 140,
      goalProgressPercent: Math.round(
        (dsSelected
          .filter((r) => r.selected)
          .reduce((s, r) => s + r.estimatedRegistrations, 0) /
          140) *
          100
      ),
      goalGap: Math.max(
        0,
        140 -
          dsSelected
            .filter((r) => r.selected)
            .reduce((s, r) => s + r.estimatedRegistrations, 0)
      ),
      overAllocated: false,
    },
    planStatus: PLAN_STATUS.APPROVED,
    planApprovedBy: marketingUser._id,
    planApprovedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
    campaignStatus: CAMPAIGN_STATUS.ASSETS_IN_REVIEW,
  });

  for (const ch of dsSelectedKeys) {
    const gen = await generator.generateAdCopy(dsCampaign, ch);
    const content = { ...gen.content };
    // Intentionally insert a sample violation in Google Search draft to showcase Compliance Center
    if (ch === 'google_search') {
      content.headline = 'Guaranteed Job in Data Science Now!';
    }
    const doc = new Asset({
      campaignId: dsCampaign._id,
      type: ASSET_TYPES.AD_COPY,
      channel: ch,
      title: `${CHANNELS[ch].label} Ad Copy`,
      content,
      generatedBy: gen.generatedBy,
      generationNote:
        ch === 'google_search'
          ? 'Demo draft containing sample policy violations for Compliance Center review.'
          : gen.generationNote,
      status: ch === 'meta' ? ASSET_STATUS.APPROVED : ASSET_STATUS.DRAFT,
      approvedBy: ch === 'meta' ? marketingUser._id : null,
      approvedAt: ch === 'meta' ? new Date(Date.now() - 1000 * 60 * 60 * 6) : null,
    });
    doc.complianceResults = validateAssetCompliance(doc);
    if (!doc.complianceResults.isCompliant) {
      doc.status = ASSET_STATUS.BLOCKED;
    }
    await doc.save();
  }
  const dsLpGen = await generator.generateLandingPage(dsCampaign);
  const dsLp = new Asset({
    campaignId: dsCampaign._id,
    type: ASSET_TYPES.LANDING_PAGE,
    channel: null,
    title: `${dsCampaign.title} Landing Page`,
    content: dsLpGen.content,
    generatedBy: dsLpGen.generatedBy,
    generationNote: dsLpGen.generationNote,
    status: ASSET_STATUS.NEEDS_REVIEW,
  });
  dsLp.complianceResults = validateAssetCompliance(dsLp);
  await dsLp.save();

  const dsFormGen = await generator.generateRegistrationForm(dsCampaign);
  const dsForm = new Asset({
    campaignId: dsCampaign._id,
    type: ASSET_TYPES.REGISTRATION_FORM,
    channel: null,
    title: `${dsCampaign.title} Registration Form`,
    content: dsFormGen.content,
    generatedBy: dsFormGen.generatedBy,
    generationNote: dsFormGen.generationNote,
    status: ASSET_STATUS.APPROVED,
    approvedBy: marketingUser._id,
    approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 5),
  });
  dsForm.complianceResults = validateAssetCompliance(dsForm);
  await dsForm.save();

  // 3. DRAFT demo campaign: Computer Science Spring Open House
  const csData = {
    title: 'Computer Science Spring Open House',
    eventType: 'Open House',
    program: 'Computer Science',
    eventDate: '2027-03-18',
    eventTime: '14:00',
    timezone: 'America/New_York',
    audience: 'Undergraduate Students',
    registrationGoal: 220,
    paidBudget: 5000,
    description: 'On-campus labs tour, faculty lightning talks, and student club showcase for prospective CS majors.',
    registrationUrl: 'https://connected.example.edu/events/cs-open-house',
    createdBy: marketingUser._id,
    isDemoData: true,
  };
  const csRecs = generateRecommendations(csData);
  const csCampaign = await Campaign.create({
    ...csData,
    recommendations: csRecs.recommendations,
    selectedChannels: csRecs.recommendations.filter((r) => r.selected).map((r) => r.channel),
    planSummary: csRecs.summary,
    planStatus: PLAN_STATUS.RECOMMENDED,
    campaignStatus: CAMPAIGN_STATUS.DRAFT,
  });

  // Seed representative Audit Log entries
  await AuditLog.insertMany([
    {
      userId: marketingUser._id,
      userEmail: marketingUser.email,
      userRole: marketingUser.role,
      action: AUDIT_ACTIONS.CAMPAIGN_CREATED,
      entityType: 'CAMPAIGN',
      entityId: String(mbaCampaign._id),
      metadata: { title: mbaCampaign.title, demo: true },
    },
    {
      userId: marketingUser._id,
      userEmail: marketingUser.email,
      userRole: marketingUser.role,
      action: AUDIT_ACTIONS.PLAN_APPROVED,
      entityType: 'CAMPAIGN',
      entityId: String(mbaCampaign._id),
      metadata: { allocatedPaidBudget: mbaCampaign.planSummary.allocatedPaidBudget, demo: true },
    },
    {
      userId: marketingUser._id,
      userEmail: marketingUser.email,
      userRole: marketingUser.role,
      action: AUDIT_ACTIONS.CAMPAIGN_LAUNCHED,
      entityType: 'LAUNCH',
      entityId: String(mbaLaunch._id),
      metadata: { campaignTitle: mbaCampaign.title, simulated: true, demo: true },
    },
    {
      userId: marketingUser._id,
      userEmail: marketingUser.email,
      userRole: marketingUser.role,
      action: AUDIT_ACTIONS.CAMPAIGN_CREATED,
      entityType: 'CAMPAIGN',
      entityId: String(dsCampaign._id),
      metadata: { title: dsCampaign.title, demo: true },
    },
    {
      userId: marketingUser._id,
      userEmail: marketingUser.email,
      userRole: marketingUser.role,
      action: AUDIT_ACTIONS.RECOMMENDATIONS_GENERATED,
      entityType: 'CAMPAIGN',
      entityId: String(csCampaign._id),
      metadata: { title: csCampaign.title, paidBudget: csCampaign.paidBudget, demo: true },
    },
  ]);

  console.log('[Seed] Created 3 demo campaigns, sample assets, 1 simulated launch record, and initial audit logs.');
}

async function runSeed() {
  try {
    await connectDatabase(env.mongodbUri);
    const marketingUser = await upsertUser({
      name: 'Maya Patel',
      email: 'marketing@connected.example.edu',
      role: ROLES.MARKETING,
      department: 'Enrollment Marketing',
    });
    await upsertUser({
      name: 'Jordan Rivera',
      email: 'advisor@connected.example.edu',
      role: ROLES.ADMISSIONS_ADVISOR,
      department: 'Admissions Advising',
    });

    await seedDemoCampaigns(marketingUser);
    console.log('[Seed] Complete.');
  } finally {
    await disconnectDatabase();
  }
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
