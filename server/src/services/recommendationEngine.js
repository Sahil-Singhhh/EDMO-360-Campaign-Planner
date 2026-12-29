import { CHANNELS, CHANNEL_KEYS } from '../constants/domain.js';

const AUDIENCE_CHANNEL_WEIGHTS = {
  'Working Professionals': {
    meta: 0.25,
    linkedin: 0.35,
    google_search: 0.25,
    retargeting: 0.15,
    organicFactor: 1.15,
    emailFactor: 1.3,
  },
  'Graduate Students': {
    meta: 0.25,
    linkedin: 0.25,
    google_search: 0.35,
    retargeting: 0.15,
    organicFactor: 1.2,
    emailFactor: 1.2,
  },
  'Undergraduate Students': {
    meta: 0.4,
    linkedin: 0.1,
    google_search: 0.3,
    retargeting: 0.2,
    organicFactor: 1.45,
    emailFactor: 1.0,
  },
  'International Students': {
    meta: 0.3,
    linkedin: 0.2,
    google_search: 0.35,
    retargeting: 0.15,
    organicFactor: 1.3,
    emailFactor: 1.15,
  },
  'Career Changers': {
    meta: 0.3,
    linkedin: 0.3,
    google_search: 0.25,
    retargeting: 0.15,
    organicFactor: 1.1,
    emailFactor: 1.25,
  },
};

const EVENT_TYPE_ORGANIC_BONUS = {
  Webinar: 1.2,
  'Virtual Information Session': 1.15,
  'Open House': 1.1,
  Workshop: 1.05,
  'Admissions Event': 1.0,
  'Campus Tour': 0.9,
};

function buildRationale(channelKey, campaign) {
  const { audience, program, eventType } = campaign;
  switch (channelKey) {
    case 'meta':
      return `Broad visual discovery for ${audience} exploring ${program} through engaging ${eventType.toLowerCase()} creatives across Facebook and Instagram.`;
    case 'linkedin':
      return `High-intent professional targeting by role, seniority, and career goals—strong fit for reaching ${audience} considering ${program}.`;
    case 'google_search':
      return `Captures active search demand from prospects explicitly researching ${program} degrees and upcoming ${eventType.toLowerCase()} opportunities.`;
    case 'retargeting':
      return `Re-engages past Connected University website visitors and incomplete registrants with low cost per registration ahead of the ${eventType.toLowerCase()}.`;
    case 'organic_social':
      return `Builds credibility with zero paid spend via faculty clips, student stories, and reminders tailored for ${audience}.`;
    case 'email':
      return `High-conversion owned channel targeting Connected University inquiry lists interested in ${program} and similar ${eventType.toLowerCase()} events.`;
    default:
      return `Supports ${eventType.toLowerCase()} awareness for ${program}.`;
  }
}

export function calculateChannelRegistrations(channelKey, budget, campaign = {}) {
  const cfg = CHANNELS[channelKey];
  if (!cfg) {
    throw new Error(`Unknown channel: ${channelKey}`);
  }

  if (cfg.classification === 'PAID') {
    const safeBudget = Math.max(0, Number(budget) || 0);
    return {
      estimatedRegistrations: Math.floor(safeBudget / cfg.costPerRegistration),
      estimateBasis: `Assumption: $${cfg.costPerRegistration} CPR (rounded down to whole registrations)`,
      isAssumption: true,
    };
  }

  // Non-paid model (never divides by zero)
  const weights = AUDIENCE_CHANNEL_WEIGHTS[campaign.audience] || {
    organicFactor: 1,
    emailFactor: 1,
  };
  const eventBonus = EVENT_TYPE_ORGANIC_BONUS[campaign.eventType] || 1;
  const factor = channelKey === 'email' ? weights.emailFactor : weights.organicFactor;
  const estimated = Math.max(1, Math.round(cfg.baseOrganicEstimate * factor * eventBonus));

  const basis =
    channelKey === 'email'
      ? `Non-paid assumption: baseline ${cfg.baseOrganicEstimate} registrations adjusted for ${campaign.audience || 'audience'} & ${campaign.eventType || 'event'} engagement`
      : `Non-paid assumption: baseline ${cfg.baseOrganicEstimate} registrations adjusted for ${campaign.audience || 'audience'} & ${campaign.eventType || 'event'} reach`;

  return {
    estimatedRegistrations: estimated,
    estimateBasis: basis,
    isAssumption: true,
  };
}

export function generateRecommendations(campaign) {
  const paidBudget = Math.max(0, Number(campaign.paidBudget) || 0);
  const weights = AUDIENCE_CHANNEL_WEIGHTS[campaign.audience] || {
    meta: CHANNELS.meta.defaultShare,
    linkedin: CHANNELS.linkedin.defaultShare,
    google_search: CHANNELS.google_search.defaultShare,
    retargeting: CHANNELS.retargeting.defaultShare,
  };

  // Allocate integer dollar amounts summing cleanly to paidBudget
  const paidKeys = CHANNEL_KEYS.filter((k) => CHANNELS[k].classification === 'PAID');
  const rawAllocations = paidKeys.map((k) => ({
    key: k,
    exact: paidBudget * (weights[k] ?? CHANNELS[k].defaultShare),
  }));

  const floored = rawAllocations.map((a) => ({
    key: a.key,
    amount: Math.floor(a.exact),
    remainder: a.exact - Math.floor(a.exact),
  }));

  let leftOver = paidBudget - floored.reduce((acc, f) => acc + f.amount, 0);
  floored
    .slice()
    .sort((a, b) => b.remainder - a.remainder)
    .forEach((item) => {
      if (leftOver > 0) {
        const target = floored.find((f) => f.key === item.key);
        target.amount += 1;
        leftOver -= 1;
      }
    });

  const allocMap = Object.fromEntries(floored.map((f) => [f.key, f.amount]));

  const recommendations = CHANNEL_KEYS.map((key) => {
    const cfg = CHANNELS[key];
    const isPaid = cfg.classification === 'PAID';
    const budget = isPaid ? allocMap[key] || 0 : 0;
    const est = calculateChannelRegistrations(key, budget, campaign);

    return {
      channel: key,
      label: cfg.label,
      classification: cfg.classification,
      audience: campaign.audience,
      rationale: buildRationale(key, campaign),
      recommendedBudget: budget,
      budget,
      costPerRegistration: cfg.costPerRegistration,
      estimatedRegistrations: est.estimatedRegistrations,
      estimateBasis: est.estimateBasis,
      isAssumption: est.isAssumption,
      // Select top channels by default (or all non-zero + owned channels)
      selected: isPaid ? budget > 0 : true,
    };
  });

  const summary = computePlanSummary(recommendations, campaign.paidBudget, campaign.registrationGoal);
  return { recommendations, summary };
}

export function normalizeAndRecalculatePlan(campaign, submittedRecommendations) {
  const recMap = new Map();
  if (Array.isArray(submittedRecommendations)) {
    for (const item of submittedRecommendations) {
      if (item && CHANNEL_KEYS.includes(item.channel)) {
        recMap.set(item.channel, item);
      }
    }
  }

  // Fallback to existing recommendations on the campaign if any channel omitted
  const existingMap = new Map();
  for (const existing of campaign.recommendations || []) {
    existingMap.set(existing.channel, existing);
  }

  const normalized = CHANNEL_KEYS.map((key) => {
    const cfg = CHANNELS[key];
    const submitted = recMap.get(key);
    const prev = existingMap.get(key);
    const isPaid = cfg.classification === 'PAID';

    const rawBudget = submitted?.budget ?? prev?.budget ?? 0;
    const budget = isPaid ? Math.max(0, Math.round(Number(rawBudget) || 0)) : 0;
    const selected = Boolean(submitted?.selected ?? prev?.selected ?? false);
    const recommendedBudget = isPaid ? (prev?.recommendedBudget ?? budget) : 0;

    const est = calculateChannelRegistrations(key, budget, campaign);

    return {
      channel: key,
      label: cfg.label,
      classification: cfg.classification,
      audience: campaign.audience,
      rationale: prev?.rationale || buildRationale(key, campaign),
      recommendedBudget,
      budget,
      costPerRegistration: cfg.costPerRegistration,
      estimatedRegistrations: est.estimatedRegistrations,
      estimateBasis: est.estimateBasis,
      isAssumption: est.isAssumption,
      selected,
    };
  });

  const selectedChannels = normalized.filter((r) => r.selected).map((r) => r.channel);
  const summary = computePlanSummary(normalized, campaign.paidBudget, campaign.registrationGoal);

  return { recommendations: normalized, selectedChannels, summary };
}

export function computePlanSummary(recommendations, totalPaidBudget, registrationGoal) {
  const safeTotalBudget = Math.max(0, Number(totalPaidBudget) || 0);
  const safeGoal = Math.max(1, Number(registrationGoal) || 1);

  let allocatedPaidBudget = 0;
  let selectedEstimatedRegistrations = 0;

  for (const rec of recommendations) {
    if (!rec.selected) continue;
    if (rec.classification === 'PAID') {
      allocatedPaidBudget += Math.max(0, Number(rec.budget) || 0);
    }
    selectedEstimatedRegistrations += Math.max(0, Number(rec.estimatedRegistrations) || 0);
  }

  const remainingPaidBudget = safeTotalBudget - allocatedPaidBudget;
  const overAllocated = allocatedPaidBudget > safeTotalBudget;
  const goalProgressPercent = Math.round((selectedEstimatedRegistrations / safeGoal) * 100);
  const goalGap = Math.max(0, safeGoal - selectedEstimatedRegistrations);

  return {
    totalPaidBudget: safeTotalBudget,
    allocatedPaidBudget,
    remainingPaidBudget,
    selectedEstimatedRegistrations,
    registrationGoal: safeGoal,
    goalProgressPercent,
    goalGap,
    overAllocated,
  };
}
