import { EVENT_TYPES, PROGRAMS, TARGET_AUDIENCES } from '../constants/domain.js';

const MONTH_MAP = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

function parseBudget(text) {
  const match = text.match(/\$\s*([\d,]+(?:\.\d+)?)\s*(k)?/i) || text.match(/budget\s*(?:of|is|:)?\s*([\d,]+)\s*(k)?/i);
  if (!match) return null;
  let value = Number(match[1].replace(/,/g, ''));
  if (Number.isNaN(value)) return null;
  if (match[2]) value *= 1000;
  return Math.round(value);
}

function parseGoal(text) {
  const match = text.match(/(\d[\d,]*)\s*(?:registrations?|attendees?|sign[- ]?ups?|leads?|goal)/i);
  if (!match) return null;
  const val = Number(match[1].replace(/,/g, ''));
  return Number.isNaN(val) || val <= 0 ? null : val;
}

function parseDate(text) {
  // ISO format YYYY-MM-DD
  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  // e.g. "January 14" or "Jan 14, 2027"
  const monthRegex = new RegExp(`\\b(${Object.keys(MONTH_MAP).join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`, 'i');
  const m = text.match(monthRegex);
  if (m) {
    const month = MONTH_MAP[m[1].toLowerCase()];
    const day = Number(m[2]);
    const now = new Date();
    let year = m[3] ? Number(m[3]) : now.getFullYear();
    const candidate = new Date(Date.UTC(year, month - 1, day));
    if (!m[3] && candidate < now) {
      year += 1;
    }
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}

function parseTime(text) {
  const match = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (match) {
    let hour = Number(match[1]);
    const minute = Number(match[2] || 0);
    const period = match[3].toLowerCase();
    if (period === 'pm' && hour < 12) hour += 12;
    if (period === 'am' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  return null;
}

/**
 * Deterministic natural-language brief extractor.
 * Never creates, approves, or launches campaigns directly—only returns a preview
 * and lists missing required fields for explicit user confirmation.
 */
export function parseCampaignPrompt(message) {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();

  const eventType =
    EVENT_TYPES.find((et) => lower.includes(et.toLowerCase())) ||
    (lower.includes('info session') ? 'Virtual Information Session' : null) ||
    (lower.includes('tour') ? 'Campus Tour' : null);

  const program =
    PROGRAMS.find((p) => lower.includes(p.toLowerCase())) ||
    (lower.includes('mba') ? 'Online MBA' : null) ||
    (lower.includes('comp sci') || lower.includes('cs ') ? 'Computer Science' : null) ||
    (lower.includes('healthcare') ? 'Healthcare Management' : null);

  const audience =
    TARGET_AUDIENCES.find((a) => lower.includes(a.toLowerCase())) ||
    (lower.includes('professionals') ? 'Working Professionals' : null) ||
    (lower.includes('international') ? 'International Students' : null) ||
    (lower.includes('undergrad') ? 'Undergraduate Students' : null) ||
    (lower.includes('graduate') || lower.includes('grad ') ? 'Graduate Students' : null) ||
    (lower.includes('career change') ? 'Career Changers' : null);

  const eventDate = parseDate(text);
  const eventTime = parseTime(text);
  const paidBudget = parseBudget(text);
  const registrationGoal = parseGoal(text);

  const title =
    program && eventType
      ? `${program} ${eventType}`
      : null;

  const extracted = {
    title,
    eventType,
    program,
    eventDate,
    eventTime,
    timezone: 'America/New_York',
    audience,
    registrationGoal,
    paidBudget,
  };

  const missingFields = [];
  if (!extracted.title) missingFields.push('title');
  if (!extracted.eventType) missingFields.push('eventType');
  if (!extracted.program) missingFields.push('program');
  if (!extracted.eventDate) missingFields.push('eventDate');
  if (!extracted.eventTime) missingFields.push('eventTime');
  if (!extracted.audience) missingFields.push('audience');
  if (extracted.registrationGoal === null) missingFields.push('registrationGoal');
  if (extracted.paidBudget === null) missingFields.push('paidBudget');

  return {
    extracted,
    missingFields,
    requiresConfirmation: true,
    note:
      missingFields.length > 0
        ? `I extracted what I could from your message. Please provide the missing fields (${missingFields.join(', ')}) before confirming creation.`
        : 'All required brief fields were detected! Review the preview below and confirm to create the draft campaign brief.',
  };
}
