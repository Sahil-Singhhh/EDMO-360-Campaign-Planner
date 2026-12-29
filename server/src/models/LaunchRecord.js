import mongoose from 'mongoose';
import { CHANNEL_KEYS } from '../constants/domain.js';

const launchedAssetSchema = new mongoose.Schema(
  {
    assetId: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset' },
    type: { type: String },
    channel: { type: String, default: null },
    title: { type: String },
    generatedBy: { type: String },
  },
  { _id: false }
);

const launchRecordSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      unique: true, // Prevents duplicate launch records at the database layer
    },
    campaignTitle: { type: String, required: true },
    program: { type: String, required: true },
    eventType: { type: String, required: true },
    eventDate: { type: String, required: true },
    selectedChannels: {
      type: [String],
      enum: CHANNEL_KEYS,
      required: true,
    },
    allocatedPaidBudget: { type: Number, required: true, min: 0 },
    estimatedRegistrations: { type: Number, required: true, min: 0 },
    approvedAssetCount: { type: Number, required: true, min: 1 },
    launchedAssets: {
      type: [launchedAssetSchema],
      default: [],
    },
    simulated: { type: Boolean, default: true },
    launchedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    launchedByEmail: { type: String, required: true },
    launchedAt: { type: Date, required: true, default: Date.now },
    isDemoData: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

launchRecordSchema.index({ launchedAt: -1 });

export const LaunchRecord = mongoose.model('LaunchRecord', launchRecordSchema);
