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

export const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'UTC',
  'Europe/London',
  'Asia/Kolkata',
  'Asia/Singapore',
];

export const CHANNEL_META = {
  meta: { label: 'Meta Ads', short: 'Meta', color: '#4f46e5', bg: 'bg-indigo-50 text-indigo-700' },
  linkedin: { label: 'LinkedIn Ads', short: 'LinkedIn', color: '#0284c7', bg: 'bg-sky-50 text-sky-700' },
  google_search: { label: 'Google Search Ads', short: 'Google Search', color: '#7c3aed', bg: 'bg-violet-50 text-violet-700' },
  retargeting: { label: 'Retargeting', short: 'Retargeting', color: '#0d9488', bg: 'bg-teal-50 text-teal-700' },
  organic_social: { label: 'Organic Social Media', short: 'Organic Social', color: '#d97706', bg: 'bg-amber-50 text-amber-700' },
  email: { label: 'Email Marketing', short: 'Email', color: '#059669', bg: 'bg-emerald-50 text-emerald-700' },
};

export const CAMPAIGN_STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'slate' },
  PLAN_APPROVED: { label: 'Plan Approved', tone: 'indigo' },
  ASSETS_IN_REVIEW: { label: 'Assets in Review', tone: 'amber' },
  READY_TO_LAUNCH: { label: 'Ready to Launch', tone: 'violet' },
  LAUNCHED: { label: 'Launched', tone: 'emerald' },
};

export const PLAN_STATUS_META = {
  DRAFT: { label: 'Brief Draft', tone: 'slate' },
  RECOMMENDED: { label: 'Plan Recommended', tone: 'indigo' },
  APPROVED: { label: 'Plan Approved', tone: 'emerald' },
};

export const ASSET_STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'slate' },
  EDITED: { label: 'Edited', tone: 'indigo' },
  NEEDS_REVIEW: { label: 'Needs Review', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'emerald' },
  BLOCKED: { label: 'Blocked', tone: 'rose' },
};

export const AUDIT_ACTION_LABELS = {
  CAMPAIGN_CREATED: 'Campaign Created',
  CAMPAIGN_EDITED: 'Campaign Edited',
  RECOMMENDATIONS_GENERATED: 'Recommendations Generated',
  BUDGET_CHANGED: 'Budget Changed',
  CHANNEL_SELECTED: 'Channels Updated',
  PLAN_APPROVED: 'Plan Approved',
  ASSET_GENERATED: 'Asset Generated',
  ASSET_REGENERATED: 'Asset Regenerated',
  ASSET_EDITED: 'Asset Edited',
  COMPLIANCE_VALIDATED: 'Compliance Validated',
  ASSET_APPROVED: 'Asset Approved',
  ASSET_APPROVAL_REJECTED: 'Approval Rejected',
  LAUNCH_CONFIRMED: 'Launch Confirmed',
  CAMPAIGN_LAUNCHED: 'Campaign Launched',
  LOGIN_SUCCESS: 'User Signed In',
};
