import { Router } from 'express';
import {
  listCampaigns,
  createCampaign,
  getCampaignById,
  updateCampaign,
  generateCampaignRecommendations,
  approveCampaignPlan,
} from '../controllers/campaignController.js';
import {
  getCampaignAssets,
  generateCampaignAssets,
} from '../controllers/assetController.js';
import { launchCampaign } from '../controllers/launchController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { ROLES } from '../constants/domain.js';
import {
  createCampaignSchema,
  updateCampaignSchema,
  approvePlanSchema,
  launchCampaignSchema,
} from '../validators/campaignValidators.js';

const router = Router();

// Strictly enforce authentication (401) and MARKETING role (403)
router.use(authenticate, authorize(ROLES.MARKETING));

router.get('/', listCampaigns);
router.post('/', validateBody(createCampaignSchema), createCampaign);
router.get('/:id', validateObjectIdParam('id'), getCampaignById);
router.put('/:id', validateObjectIdParam('id'), validateBody(updateCampaignSchema), updateCampaign);
router.post('/:id/recommendations', validateObjectIdParam('id'), generateCampaignRecommendations);
router.post('/:id/approve-plan', validateObjectIdParam('id'), validateBody(approvePlanSchema), approveCampaignPlan);
router.get('/:id/assets', validateObjectIdParam('id'), getCampaignAssets);
router.post('/:id/generate-assets', validateObjectIdParam('id'), generateCampaignAssets);
router.post('/:id/launch', validateObjectIdParam('id'), validateBody(launchCampaignSchema), launchCampaign);

export default router;
