import { describe, it, expect } from 'vitest';
import { validateAssetCompliance } from '../src/services/complianceService.js';
import { ASSET_TYPES } from '../src/constants/domain.js';

describe('Compliance Service Rules', () => {
  const baseGoogleAd = {
    type: ASSET_TYPES.AD_COPY,
    channel: 'google_search',
    content: {
      channel: 'google_search',
      headline: 'A'.repeat(30),
      description: 'B'.repeat(90),
      primaryText: 'Join Connected University to explore our graduate programs.',
      callToAction: 'Register Now',
    },
  };

  it('passes when Google Search headline is exactly 30 characters', () => {
    const result = validateAssetCompliance({
      ...baseGoogleAd,
      content: { ...baseGoogleAd.content, headline: 'Online MBA Info Session Live!!' },
    });
    expect('Online MBA Info Session Live!!'.length).toBe(30);
    expect(result.isCompliant).toBe(true);
    expect(result.failedChecks.find((c) => c.code === 'GOOGLE_HEADLINE_LIMIT')).toBeUndefined();
  });

  it('fails when Google Search headline is 31 characters', () => {
    const headline31 = 'Online MBA Info Session Live!!!';
    expect(headline31.length).toBe(31);
    const result = validateAssetCompliance({
      ...baseGoogleAd,
      content: { ...baseGoogleAd.content, headline: headline31 },
    });
    expect(result.isCompliant).toBe(false);
    expect(result.failedChecks.some((c) => c.code === 'GOOGLE_HEADLINE_LIMIT')).toBe(true);
  });

  it('passes when Google Search description is exactly 90 characters', () => {
    const desc90 = 'Join Connected University for our live Online MBA webinar and meet faculty advisors today.';
    expect(desc90.length).toBe(90);
    const result = validateAssetCompliance({
      ...baseGoogleAd,
      content: { ...baseGoogleAd.content, description: desc90 },
    });
    expect(result.isCompliant).toBe(true);
    expect(result.failedChecks.find((c) => c.code === 'GOOGLE_DESCRIPTION_LIMIT')).toBeUndefined();
  });

  it('fails when Google Search description is 91 characters', () => {
    const desc91 = 'Join Connected University for our live Online MBA webinar and meet faculty advisors today..';
    expect(desc91.length).toBe(91);
    const result = validateAssetCompliance({
      ...baseGoogleAd,
      content: { ...baseGoogleAd.content, description: desc91 },
    });
    expect(result.isCompliant).toBe(false);
    expect(result.failedChecks.some((c) => c.code === 'GOOGLE_DESCRIPTION_LIMIT')).toBe(true);
  });

  it('blocks prohibited admission guarantee language (case-insensitive & normalized)', () => {
    const result = validateAssetCompliance({
      type: ASSET_TYPES.AD_COPY,
      channel: 'meta',
      content: {
        channel: 'meta',
        headline: 'Enroll Now',
        description: 'Limited seats available',
        primaryText: 'Attend this webinar for GUARANTEED   ADMISSION to our program!',
        callToAction: 'RSVP',
      },
    });
    expect(result.isCompliant).toBe(false);
    expect(result.failedChecks.some((c) => c.code === 'PROHIBITED_ADMISSION_PROMISE')).toBe(true);
  });

  it('blocks prohibited employment / outcome guarantee language across landing page fields', () => {
    const result = validateAssetCompliance({
      type: ASSET_TYPES.LANDING_PAGE,
      channel: null,
      content: {
        heroHeading: 'Advance Your Degree',
        subheading: 'Live Online Info Session',
        programIntroduction: 'Every graduate receives guaranteed employment after completion.',
        benefits: ['Connect with faculty', 'Learn about scholarships'],
        ctaLabel: 'Register',
        footer: 'Connected University',
      },
    });
    expect(result.isCompliant).toBe(false);
    expect(result.failedChecks.some((c) => c.code === 'PROHIBITED_OUTCOME_PROMISE')).toBe(true);
  });

  it('does not falsely block legitimate academic wording', () => {
    const result = validateAssetCompliance({
      type: ASSET_TYPES.LANDING_PAGE,
      channel: null,
      content: {
        heroHeading: 'Online MBA Information Session',
        subheading: 'Learn about admissions requirements and career market insights',
        programIntroduction: 'Explore employment trends, salary benchmarks, and our holistic admission process.',
        benefits: ['Live faculty Q&A', 'Curriculum overview'],
        ctaLabel: 'Register Now',
        footer: 'Connected University',
      },
    });
    expect(result.isCompliant).toBe(true);
  });

  it('blocks registration form when email consent field is missing', () => {
    const result = validateAssetCompliance({
      type: ASSET_TYPES.REGISTRATION_FORM,
      channel: null,
      content: {
        formTitle: 'Event Registration',
        submitLabel: 'Register',
        fields: [
          { name: 'firstName' },
          { name: 'lastName' },
          { name: 'email' },
          { name: 'programOfInterest' },
          { name: 'studentCategory' },
        ],
      },
    });
    expect(result.isCompliant).toBe(false);
    expect(result.failedChecks.some((c) => c.code === 'EMAIL_CONSENT')).toBe(true);
  });

  it('passes registration form compliance when email consent is optional and unchecked by default', () => {
    const result = validateAssetCompliance({
      type: ASSET_TYPES.REGISTRATION_FORM,
      channel: null,
      content: {
        formTitle: 'Event Registration',
        submitLabel: 'Register',
        fields: [
          { name: 'firstName' },
          { name: 'lastName' },
          { name: 'email' },
          { name: 'programOfInterest' },
          { name: 'studentCategory' },
        ],
        emailConsent: {
          name: 'emailMarketingConsent',
          type: 'checkbox',
          required: false,
          defaultChecked: false,
          consentLanguage: 'Yes, I want optional email updates from Connected University.',
        },
      },
    });
    expect(result.isCompliant).toBe(true);
    expect(result.passedChecks.some((c) => c.code === 'EMAIL_CONSENT')).toBe(true);
  });

  it('blocks registration form when email consent is required or pre-checked', () => {
    const result = validateAssetCompliance({
      type: ASSET_TYPES.REGISTRATION_FORM,
      channel: null,
      content: {
        formTitle: 'Event Registration',
        submitLabel: 'Register',
        fields: [
          { name: 'firstName' },
          { name: 'lastName' },
          { name: 'email' },
          { name: 'programOfInterest' },
          { name: 'studentCategory' },
        ],
        emailConsent: {
          name: 'emailMarketingConsent',
          type: 'checkbox',
          required: true,
          defaultChecked: true,
          consentLanguage: 'Yes, send me marketing emails about Connected University.',
        },
      },
    });
    expect(result.isCompliant).toBe(false);
    expect(result.failedChecks.filter((c) => c.code === 'EMAIL_CONSENT').length).toBe(2);
  });
});
