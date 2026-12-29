import { Router } from 'express';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import campaignRoutes from './campaignRoutes.js';
import assetRoutes from './assetRoutes.js';
import auditRoutes from './auditRoutes.js';
import chatRoutes from './chatRoutes.js';
import { listLaunchHistory } from '../controllers/launchController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { ROLES } from '../constants/domain.js';
import { COMPLIANCE_POLICY } from '../constants/compliance.js';
import { getGeneratorStatus } from '../services/textGenerator/index.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'edmo-360-api',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/assets', assetRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/chat', chatRoutes);

router.get('/launches', authenticate, authorize(ROLES.MARKETING), listLaunchHistory);

router.get('/settings/meta', authenticate, (_req, res) => {
  res.status(200).json({
    generatorStatus: getGeneratorStatus(),
    compliancePolicy: COMPLIANCE_POLICY,
  });
});

export default router;
