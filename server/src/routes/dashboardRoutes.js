import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { ROLES } from '../constants/domain.js';

const router = Router();

router.use(authenticate, authorize(ROLES.MARKETING));
router.get('/stats', getDashboardStats);

export default router;
