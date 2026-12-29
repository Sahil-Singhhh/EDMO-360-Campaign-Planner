import mongoose from 'mongoose';
import { ROLES, AUDIT_ACTIONS } from '../constants/domain.js';

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    userEmail: {
      type: String,
      required: true,
      immutable: true,
      lowercase: true,
    },
    userRole: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
      immutable: true,
    },
    action: {
      type: String,
      enum: Object.values(AUDIT_ACTIONS),
      required: true,
      immutable: true,
    },
    entityType: {
      type: String,
      enum: ['USER', 'CAMPAIGN', 'ASSET', 'LAUNCH'],
      required: true,
      immutable: true,
    },
    entityId: {
      type: String,
      required: true,
      immutable: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
      immutable: true,
    },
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

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
