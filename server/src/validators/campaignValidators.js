import { z } from 'zod';
import { EVENT_TYPES, PROGRAMS, TARGET_AUDIENCES, CHANNEL_KEYS } from '../constants/domain.js';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Registration URL must start with http:// or https://' }
  )
  .optional()
  .default('');

const validDateString = z
  .string()
  .trim()
  .regex(isoDateRegex, 'Event date must be in YYYY-MM-DD format.')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'Event date must be a valid calendar date.');

export const createCampaignSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Event title must be at least 4 characters.')
    .max(140, 'Event title must be at most 140 characters.'),
  eventType: z.enum(EVENT_TYPES, { errorMap: () => ({ message: 'Please select a valid event type.' }) }),
  program: z.enum(PROGRAMS, { errorMap: () => ({ message: 'Please select a valid program.' }) }),
  eventDate: validDateString,
  eventTime: z.string().trim().regex(timeRegex, 'Event time must be in HH:MM format.'),
  timezone: z.string().trim().min(2).max(60).default('America/New_York'),
  audience: z.enum(TARGET_AUDIENCES, { errorMap: () => ({ message: 'Please select a valid target audience.' }) }),
  registrationGoal: z.coerce
    .number()
    .int('Registration goal must be a whole number.')
    .min(1, 'Registration goal must be at least 1.')
    .max(100000, 'Registration goal cannot exceed 100,000.'),
  paidBudget: z.coerce
    .number()
    .min(0, 'Paid marketing budget cannot be negative.')
    .max(10000000, 'Paid marketing budget exceeds maximum limit.'),
  description: z.string().trim().max(2000).optional().default(''),
  registrationUrl: optionalUrl,
  additionalInstructions: z.string().trim().max(1500).optional().default(''),
});

export const updateCampaignSchema = createCampaignSchema.partial();

export const approvePlanSchema = z.object({
  recommendations: z
    .array(
      z.object({
        channel: z.enum(CHANNEL_KEYS),
        budget: z.coerce.number().min(0, 'Channel budget cannot be negative.').max(10000000),
        selected: z.boolean(),
      })
    )
    .min(1, 'At least one recommendation entry is required.'),
});

export const launchCampaignSchema = z.object({
  confirmed: z.literal(true, {
    errorMap: () => ({ message: 'Explicit launch confirmation is required.' }),
  }),
});

export const chatPlanSchema = z.object({
  message: z.string().trim().min(3, 'Please enter a campaign planning prompt.').max(1000),
});
