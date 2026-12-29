export const ROLES = Object.freeze({
  MARKETING: 'MARKETING',
  ADMISSIONS_ADVISOR: 'ADMISSIONS_ADVISOR',
});

export const EVENT_TYPES = [
  'Webinar',
  'Open House',
  'Virtual Information Session',
  'Campus Tour',
  'Admissions Event',
  'Workshop',
];

export const PROGRAMS = [
  'Online MBA',
  'Computer Science',
  'Data Science',
  'Business Administration',
  'Engineering',
  'Healthcare Management',
];

export const TARGET_AUDIENCES = [
  'Undergraduate Students',
  'Graduate Students',
  'Working Professionals',
  'International Students',
  'Career Changers',
];

export const CHANNELS = Object.freeze({
  meta: {
    key: 'meta',
    label: 'Meta Ads',
    classification: 'PAID',
    costPerRegistration: 25,
    baseOrganicEstimate: 0,
    defaultShare: 0.3,
  },
  linkedin: {
    key: 'linkedin',
    label: 'LinkedIn Ads',
    classification: 'PAID',
    costPerRegistration: 50,
    baseOrganicEstimate: 0,
    defaultShare: 0.25,
  },
  google_search: {
    key: 'google_search',
    label: 'Google Search Ads',
    classification: 'PAID',
    costPerRegistration: 20,
    baseOrganicEstimate: 0,
    defaultShare: 0.3,
  },
  retargeting: {
    key: 'retargeting',
    label: 'Retargeting',
    classification: 'PAID',
    costPerRegistration: 10,
    baseOrganicEstimate: 0,
    defaultShare: 0.15,
  },
  organic_social: {
    key: 'organic_social',
    label: 'Organic Social Media',
    classification: 'ORGANIC',
    costPerRegistration: 0,
    baseOrganicEstimate: 18,
    defaultShare: 0,
  },
  email: {
    key: 'email',
    label: 'Email Marketing',
    classification: 'ORGANIC',
    costPerRegistration: 0,
    baseOrganicEstimate: 35,
    defaultShare: 0,
  },
});

export const CHANNEL_KEYS = Object.keys(CHANNELS);

export const PLAN_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  RECOMMENDED: 'RECOMMENDED',
  APPROVED: 'APPROVED',
});

export const CAMPAIGN_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PLAN_APPROVED: 'PLAN_APPROVED',
  ASSETS_IN_REVIEW: 'ASSETS_IN_REVIEW',
  READY_TO_LAUNCH: 'READY_TO_LAUNCH',
  LAUNCHED: 'LAUNCHED',
});

export const ASSET_TYPES = Object.freeze({
  AD_COPY: 'AD_COPY',
  LANDING_PAGE: 'LANDING_PAGE',
  REGISTRATION_FORM: 'REGISTRATION_FORM',
});

export const ASSET_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  EDITED: 'EDITED',
  NEEDS_REVIEW: 'NEEDS_REVIEW',
  APPROVED: 'APPROVED',
  BLOCKED: 'BLOCKED',
});

export const AUDIT_ACTIONS = Object.freeze({
  CAMPAIGN_CREATED: 'CAMPAIGN_CREATED',
  CAMPAIGN_EDITED: 'CAMPAIGN_EDITED',
  RECOMMENDATIONS_GENERATED: 'RECOMMENDATIONS_GENERATED',
  BUDGET_CHANGED: 'BUDGET_CHANGED',
  CHANNEL_SELECTED: 'CHANNEL_SELECTED',
  PLAN_APPROVED: 'PLAN_APPROVED',
  ASSET_GENERATED: 'ASSET_GENERATED',
  ASSET_REGENERATED: 'ASSET_REGENERATED',
  ASSET_EDITED: 'ASSET_EDITED',
  COMPLIANCE_VALIDATED: 'COMPLIANCE_VALIDATED',
  ASSET_APPROVED: 'ASSET_APPROVED',
  ASSET_APPROVAL_REJECTED: 'ASSET_APPROVAL_REJECTED',
  LAUNCH_CONFIRMED: 'LAUNCH_CONFIRMED',
  CAMPAIGN_LAUNCHED: 'CAMPAIGN_LAUNCHED',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
});

export const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Kolkata',
  'Asia/Singapore',
];
