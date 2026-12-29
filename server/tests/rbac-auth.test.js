import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { ROLES } from '../src/constants/domain.js';
import { createTestUser, sampleBriefPayload } from './helpers.js';

const app = createApp();

describe('Authentication & RBAC Enforcement', () => {
  it('returns HTTP 401 when accessing protected endpoints without a token', async () => {
    const res1 = await request(app).get('/api/campaigns');
    expect(res1.status).toBe(401);

    const res2 = await request(app).get('/api/dashboard/stats');
    expect(res2.status).toBe(401);

    const res3 = await request(app).get('/api/audit-logs');
    expect(res3.status).toBe(401);
  });

  it('authenticates demo users via /api/auth/login without exposing passwordHash', async () => {
    const { password } = await createTestUser(ROLES.MARKETING);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'marketing@connected.example.edu', password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('marketing@connected.example.edu');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('allows MARKETING user to access planner and campaign endpoints', async () => {
    const { token } = await createTestUser(ROLES.MARKETING);

    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send(sampleBriefPayload);
    expect(createRes.status).toBe(201);
    expect(createRes.body.campaign.title).toBe(sampleBriefPayload.title);

    const listRes = await request(app)
      .get('/api/campaigns')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.campaigns.length).toBe(1);
  });

  it('returns HTTP 403 when ADMISSIONS_ADVISOR attempts to access restricted campaign APIs', async () => {
    const { token: advisorToken } = await createTestUser(ROLES.ADMISSIONS_ADVISOR);

    const endpoints = [
      { method: 'get', path: '/api/campaigns' },
      { method: 'post', path: '/api/campaigns', body: sampleBriefPayload },
      { method: 'get', path: '/api/dashboard/stats' },
      { method: 'get', path: '/api/audit-logs' },
      { method: 'get', path: '/api/assets' },
      { method: 'get', path: '/api/launches' },
    ];

    for (const ep of endpoints) {
      const req = request(app)[ep.method](ep.path).set('Authorization', `Bearer ${advisorToken}`);
      const res = ep.body ? await req.send(ep.body) : await req;
      expect(res.status).toBe(403);
    }
  });
});
