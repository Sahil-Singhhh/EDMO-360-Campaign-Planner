import mongoose from 'mongoose';
import { ASSET_TYPES, ASSET_STATUS, CHANNEL_KEYS } from '../constants/domain.js';

const complianceCheckSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    label: { type: String, required: true },
    message: { type: String, required: true },
    field: { type: String, default: null },
    severity: { type: String, enum: ['pass', 'error', 'warning'], required: true },
  },
  { _id: false }
);

const complianceResultsSchema = new mongoose.Schema(
  {
    isCompliant: { type: Boolean, default: false },
    passedChecks: { type: [complianceCheckSchema], default: [] },
    failedChecks: { type: [complianceCheckSchema], default: [] },
    warnings: { type: [complianceCheckSchema], default: [] },
    errors: { type: [String], default: [] },
    fieldIssues: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    validatedAt: { type: Date, default: null },
  },
  { _id: false, suppressReservedKeysWarning: true }
);

const assetSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(ASSET_TYPES),
      required: true,
    },
    channel: {
      type: String,
      enum: [...CHANNEL_KEYS, null],
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    content: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(ASSET_STATUS),
      default: ASSET_STATUS.DRAFT,
    },
    complianceResults: {
      type: complianceResultsSchema,
      default: () => ({}),
    },
    generatedBy: {
      type: String,
      required: true,
      default: 'TemplateGenerator',
    },
    fallbackUsed: {
      type: Boolean,
      default: false,
    },
    generationNote: {
      type: String,
      default: '',
    },
    revision: {
      type: Number,
      default: 1,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    lastEditedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastEditedAt: {
      type: Date,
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

assetSchema.index({ campaignId: 1, type: 1, channel: 1 });
assetSchema.index({ status: 1 });

export const Asset = mongoose.model('Asset', assetSchema);
