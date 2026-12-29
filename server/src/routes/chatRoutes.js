import { Router } from 'express';
import { parseBriefFromChat } from '../controllers/chatController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { ROLES } from '../constants/domain.js';
import { chatPlanSchema } from '../validators/campaignValidators.js';

const router = Router();

router.use(authenticate, authorize(ROLES.MARKETING));
router.post('/parse-brief', validateBody(chatPlanSchema), parseBriefFromChat);

export default router;
