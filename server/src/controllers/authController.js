import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AUDIT_ACTIONS } from '../constants/domain.js';
import { recordAuditLog } from '../services/auditService.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;
    const normalizedEmail = email.toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Invalid email or password.',
      });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user);

    await recordAuditLog({
      user,
      action: AUDIT_ACTIONS.LOGIN_SUCCESS,
      entityType: 'USER',
      entityId: user._id,
      metadata: { role: user.role },
    });

    return res.status(200).json({
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function registerDisabled(_req, res) {
  return res.status(403).json({
    error: 'Registration disabled',
    message: 'Public account registration is disabled for Connected University EDMO 360. Contact your administrator.',
  });
}

export async function getMe(req, res) {
  return res.status(200).json({ user: req.user.toJSON() });
}
