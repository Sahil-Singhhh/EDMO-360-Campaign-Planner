import { Router } from 'express';
import { login, registerDisabled, getMe } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { loginSchema } from '../validators/authValidators.js';

const router = Router();

router.post('/login', authRateLimiter, validateBody(loginSchema), login);
router.post('/register', authRateLimiter, registerDisabled);
router.get('/me', authenticate, getMe);

export default router;
