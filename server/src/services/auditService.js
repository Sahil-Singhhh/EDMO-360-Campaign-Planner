import { AuditLog } from '../models/AuditLog.js';

/**
 * Records an immutable audit trail entry with a server-generated timestamp.
 * Never accepts client-supplied timestamps or user identity overrides.
 */
export async function recordAuditLog({ user, action, entityType, entityId, metadata = {} }) {
  if (!user || !action || !entityType || !entityId) {
    throw new Error('recordAuditLog requires user, action, entityType, and entityId');
  }

  return AuditLog.create({
    userId: user._id || user.id,
    userEmail: user.email,
    userRole: user.role,
    action,
    entityType,
    entityId: String(entityId),
    metadata,
  });
}
