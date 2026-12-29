import { Router } from 'express';
import {
  listAllAssetsForCompliance,
  updateAsset,
  regenerateAsset,
  validateAsset,
  approveAsset,
} from '../controllers/assetController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { ROLES } from '../constants/domain.js';
import { updateAssetSchema } from '../validators/assetValidators.js';

const router = Router();

// Strictly enforce authentication (401) and MARKETING role (403)
router.use(authenticate, authorize(ROLES.MARKETING));

router.get('/', listAllAssetsForCompliance);
router.put('/:id', validateObjectIdParam('id'), validateBody(updateAssetSchema), updateAsset);
router.post('/:id/regenerate', validateObjectIdParam('id'), regenerateAsset);
router.post('/:id/validate', validateObjectIdParam('id'), validateAsset);
router.post('/:id/approve', validateObjectIdParam('id'), approveAsset);

export default router;
