import mongoose from 'mongoose';
import {
  EVENT_TYPES,
  PROGRAMS,
  TARGET_AUDIENCES,
  CHANNEL_KEYS,
  PLAN_STATUS,
  CAMPAIGN_STATUS,
} from '../constants/domain.js';

const recommendationSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: CHANNEL_KEYS,
      required: true,
    },
    label: { type: String, required: true },
    classification: { type: String, enum: ['PAID', 'ORGANIC'], required: true },
    audience: { type: String, required: true },
    rationale: { type: String, required: true },
    recommendedBudget: { type: Number, required: true, min: 0 },
    budget: { type: Number, required: true, min: 0 },
    costPerRegistration: { type: Number, required: true, min: 0 },
    estimatedRegistrations: { type: Number, required: true, min: 0 },
    estimateBasis: { type: String, required: true },
    isAssumption: { type: Boolean, default: true },
    selected: { type: Boolean, default: false },
  },
  { _id: false }
);

const planSummarySchema = new mongoose.Schema(
  {
    totalPaidBudget: { type: Number, default: 0 },
    allocatedPaidBudget: { type: Number, default: 0 },
    remainingPaidBudget: { type: Number, default: 0 },
    selectedEstimatedRegistrations: { type: Number, default: 0 },
    registrationGoal: { type: Number, default: 0 },
    goalProgressPercent: { type: Number, default: 0 },
    goalGap: { type: Number, default: 0 },
    overAllocated: { type: Boolean, default: false },
  },
  { _id: false }
);

const campaignSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 4,
      maxlength: 140,
    },
    eventType: {
      type: String,
      enum: EVENT_TYPES,
      required: true,
    },
    program: {
      type: String,
      enum: PROGRAMS,
      required: true,
    },
    eventDate: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    eventTime: {
      type: String, // HH:MM
      required: true,
    },
    timezone: {
      type: String,
      required: true,
      default: 'America/New_York',
    },
    audience: {
      type: String,
      enum: TARGET_AUDIENCES,
      required: true,
    },
    registrationGoal: {
      type: Number,
      required: true,
      min: 1,
      max: 100000,
    },
    paidBudget: {
      type: Number,
      required: true,
      min: 0,
      max: 10000000,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    registrationUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    additionalInstructions: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    recommendations: {
      type: [recommendationSchema],
      default: [],
    },
    selectedChannels: {
      type: [String],
      enum: CHANNEL_KEYS,
      default: [],
    },
    planSummary: {
      type: planSummarySchema,
      default: () => ({}),
    },
    planStatus: {
      type: String,
      enum: Object.values(PLAN_STATUS),
      default: PLAN_STATUS.DRAFT,
    },
    planApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    planApprovedAt: {
      type: Date,
      default: null,
    },
    campaignStatus: {
      type: String,
      enum: Object.values(CAMPAIGN_STATUS),
      default: CAMPAIGN_STATUS.DRAFT,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    launchedAt: {
      type: Date,
      default: null,
    },
    launchedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

campaignSchema.index({ createdBy: 1, createdAt: -1 });
campaignSchema.index({ campaignStatus: 1, createdAt: -1 });
campaignSchema.index({ planStatus: 1 });

export const Campaign = mongoose.model('Campaign', campaignSchema);
