import { Router } from 'express';
import { listAuditLogs } from '../controllers/auditController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { ROLES } from '../constants/domain.js';

const router = Router();

// Read-only, immutable audit log access restricted to MARKETING
router.use(authenticate, authorize(ROLES.MARKETING));
router.get('/', listAuditLogs);

export default router;
