import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { ROLES, ASSET_STATUS, CAMPAIGN_STATUS } from '../src/constants/domain.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { createTestUser, sampleBriefPayload } from './helpers.js';

const app = createApp();

async function setupApprovedCampaignWithAssets(token) {
  const createRes = await request(app)
    .post('/api/campaigns')
    .set('Authorization', `Bearer ${token}`)
    .send(sampleBriefPayload);
  const campaignId = createRes.body.campaign._id;

  const recRes = await request(app)
    .post(`/api/campaigns/${campaignId}/recommendations`)
    .set('Authorization', `Bearer ${token}`);
  expect(recRes.status).toBe(200);

  const approvePlanRes = await request(app)
    .post(`/api/campaigns/${campaignId}/approve-plan`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      recommendations: recRes.body.recommendations.map((r) => ({
        channel: r.channel,
        budget: r.budget,
        selected: ['google_search', 'email'].includes(r.channel),
      })),
    });
  expect(approvePlanRes.status).toBe(200);

  const genRes = await request(app)
    .post(`/api/campaigns/${campaignId}/generate-assets`)
    .set('Authorization', `Bearer ${token}`);
  expect(genRes.status).toBe(201);

  return { campaignId, assets: genRes.body.assets };
}

describe('End-to-End Campaign Workflow & Gates', () => {
  it('blocks plan approval when selected paid budgets exceed brief paidBudget', async () => {
    const { token } = await createTestUser(ROLES.MARKETING);
    const createRes = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...sampleBriefPayload, paidBudget: 1000 });
    const campaignId = createRes.body.campaign._id;

    const overAllocatedRes = await request(app)
      .post(`/api/campaigns/${campaignId}/approve-plan`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        recommendations: [
          { channel: 'meta', budget: 800, selected: true },
          { channel: 'google_search', budget: 600, selected: true },
          { channel: 'email', budget: 0, selected: true },
        ],
      });

    expect(overAllocatedRes.status).toBe(400);
    expect(overAllocatedRes.body.error).toMatch(/over-allocated/i);
  });

  it('rejects asset approval when backend compliance fails and ignores client status tampering', async () => {
    const { token } = await createTestUser(ROLES.MARKETING);
    const { assets } = await setupApprovedCampaignWithAssets(token);
    const googleAsset = assets.find((a) => a.channel === 'google_search');

    const editRes = await request(app)
      .put(`/api/assets/${googleAsset._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        content: {
          ...googleAsset.content,
          headline: 'Guaranteed admission with this super long headline',
        },
        status: 'APPROVED', // Attempted tampering
        complianceResults: { isCompliant: true }, // Attempted tampering
      });

    expect(editRes.status).toBe(200);
    expect(editRes.body.asset.status).toBe(ASSET_STATUS.BLOCKED);
    expect(editRes.body.asset.complianceResults.isCompliant).toBe(false);

    const approveRes = await request(app)
      .post(`/api/assets/${googleAsset._id}/approve`)
      .set('Authorization', `Bearer ${token}`);
    expect(approveRes.status).toBe(400);
    expect(approveRes.body.asset.status).toBe(ASSET_STATUS.BLOCKED);
  });

  it('fails campaign launch when assets are unapproved', async () => {
    const { token } = await createTestUser(ROLES.MARKETING);
    const { campaignId } = await setupApprovedCampaignWithAssets(token);

    const launchRes = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmed: true });

    expect(launchRes.status).toBe(400);
    expect(launchRes.body.error).toMatch(/unapproved/i);
  });

  it('revokes approval and marks NEEDS_REVIEW when an approved asset is edited', async () => {
    const { token } = await createTestUser(ROLES.MARKETING);
    const { assets } = await setupApprovedCampaignWithAssets(token);
    const emailAsset = assets.find((a) => a.channel === 'email');

    const approveRes = await request(app)
      .post(`/api/assets/${emailAsset._id}/approve`)
      .set('Authorization', `Bearer ${token}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.asset.status).toBe(ASSET_STATUS.APPROVED);

    const editRes = await request(app)
      .put(`/api/assets/${emailAsset._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        content: {
          ...emailAsset.content,
          headline: 'Updated Invite: Online MBA Spring Webinar',
        },
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.approvalRevoked).toBe(true);
    expect(editRes.body.asset.status).toBe(ASSET_STATUS.NEEDS_REVIEW);
    expect(editRes.body.asset.approvedAt).toBeNull();
  });

  it('succeeds launch only when all required assets are approved, prevents duplicate launches, and creates audit logs', async () => {
    const { token } = await createTestUser(ROLES.MARKETING);
    const { campaignId, assets } = await setupApprovedCampaignWithAssets(token);

    for (const asset of assets) {
      const res = await request(app)
        .post(`/api/assets/${asset._id}/approve`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.asset.status).toBe(ASSET_STATUS.APPROVED);
    }

    // Launch succeeds
    const launchRes = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmed: true });

    expect(launchRes.status, JSON.stringify(launchRes.body)).toBe(200);
    expect(launchRes.body.campaign.campaignStatus).toBe(CAMPAIGN_STATUS.LAUNCHED);
    expect(launchRes.body.launchRecord.simulated).toBe(true);

    // Duplicate launch is blocked with HTTP 409
    const dupRes = await request(app)
      .post(`/api/campaigns/${campaignId}/launch`)
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmed: true });
    expect(dupRes.status).toBe(409);

    // Audit trail captures all major lifecycle actions
    const logs = await AuditLog.find({}).lean();
    const actions = new Set(logs.map((l) => l.action));
    expect(actions.has('CAMPAIGN_CREATED')).toBe(true);
    expect(actions.has('RECOMMENDATIONS_GENERATED')).toBe(true);
    expect(actions.has('PLAN_APPROVED')).toBe(true);
    expect(actions.has('ASSET_GENERATED')).toBe(true);
    expect(actions.has('ASSET_APPROVED')).toBe(true);
    expect(actions.has('LAUNCH_CONFIRMED')).toBe(true);
    expect(actions.has('CAMPAIGN_LAUNCHED')).toBe(true);

    // Audit log API returns paginated records
    const auditRes = await request(app)
      .get('/api/audit-logs?page=1&limit=5')
      .set('Authorization', `Bearer ${token}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.logs.length).toBe(5);
    expect(auditRes.body.pagination.total).toBeGreaterThanOrEqual(7);
  });
});
