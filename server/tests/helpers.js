import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../src/models/User.js';
import { ROLES } from '../src/constants/domain.js';

export async function createTestUser(role = ROLES.MARKETING, overrides = {}) {
  const email =
    overrides.email ||
    (role === ROLES.MARKETING ? 'marketing@connected.example.edu' : 'advisor@connected.example.edu');
  const password = overrides.password || 'TestPass#2026!';
  const passwordHash = await bcrypt.hash(password, 4);

  const user = await User.create({
    name: overrides.name || (role === ROLES.MARKETING ? 'Test Marketer' : 'Test Advisor'),
    email,
    passwordHash,
    role,
  });

  const token = jwt.sign(
    { sub: String(user._id), role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return { user, token, password };
}

export const sampleBriefPayload = {
  title: 'Online MBA Spring Webinar',
  eventType: 'Webinar',
  program: 'Online MBA',
  eventDate: '2027-01-14',
  eventTime: '18:00',
  timezone: 'America/New_York',
  audience: 'Working Professionals',
  registrationGoal: 150,
  paidBudget: 4000,
  description: 'Explore our flexible Online MBA with faculty leadership.',
  registrationUrl: 'https://connected.example.edu/events/mba',
};
