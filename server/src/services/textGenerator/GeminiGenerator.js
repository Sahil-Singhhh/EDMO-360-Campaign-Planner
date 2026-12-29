import { TextGenerator } from './TextGenerator.js';
import { TemplateGenerator } from './TemplateGenerator.js';
import { CHANNELS } from '../../constants/domain.js';

/**
 * Optional GeminiGenerator provider using Google's Gemini REST API.
 * Gracefully falls back to TemplateGenerator whenever API key is absent,
 * unreachable, times out, or returns invalid output.
 */
export class GeminiGenerator extends TextGenerator {
  constructor({ apiKey, model = 'gemini-2.0-flash', fallback = new TemplateGenerator() } = {}) {
    super('GeminiGenerator');
    this.apiKey = apiKey;
    this.model = model;
    this.fallback = fallback;
  }

  async _callGemini(prompt) {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.6,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini API returned status ${response.status}`);
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('Gemini API returned empty content');
      }
      return JSON.parse(text);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async generateAdCopy(campaign, channel) {
    try {
      const channelMeta = CHANNELS[channel] || { label: channel, classification: 'PAID' };
      const limitRules =
        channel === 'google_search'
          ? 'CRITICAL: headline MUST be <= 30 characters and description MUST be <= 90 characters.'
          : 'Keep headline crisp and compelling.';

      const prompt = [
        'You are a compliant higher-education marketing copywriter for Connected University.',
        'NEVER promise guaranteed admission, guaranteed acceptance, guaranteed job, guaranteed salary, or guaranteed placement.',
        `Return strict JSON with keys: headline, description, primaryText, callToAction.`,
        `Channel: ${channelMeta.label} (${channel})`,
        `Event: ${campaign.title} (${campaign.eventType})`,
        `Program: ${campaign.program}`,
        `Date/Time: ${campaign.eventDate} ${campaign.eventTime} ${campaign.timezone}`,
        `Audience: ${campaign.audience}`,
        `Description: ${campaign.description || 'N/A'}`,
        limitRules,
      ].join('\n');

      const parsed = await this._callGemini(prompt);
      if (!parsed.headline || !parsed.description || !parsed.primaryText || !parsed.callToAction) {
        throw new Error('Incomplete JSON returned by Gemini');
      }

      return {
        content: {
          channel,
          channelLabel: channelMeta.label,
          headline: String(parsed.headline).trim(),
          description: String(parsed.description).trim(),
          primaryText: String(parsed.primaryText).trim(),
          callToAction: String(parsed.callToAction).trim(),
          targetAudience: campaign.audience,
          metadata: {
            classification: channelMeta.classification,
            eventType: campaign.eventType,
            program: campaign.program,
            eventDate: campaign.eventDate,
            eventTime: campaign.eventTime,
            timezone: campaign.timezone,
            headlineLength: String(parsed.headline).trim().length,
            descriptionLength: String(parsed.description).trim().length,
          },
        },
        generatedBy: this.name,
        fallbackUsed: false,
        generationNote: `Generated via Gemini (${this.model}).`,
      };
    } catch (err) {
      const fb = await this.fallback.generateAdCopy(campaign, channel);
      return {
        ...fb,
        fallbackUsed: true,
        generationNote: `Gemini unavailable (${err.message}); fell back to TemplateGenerator.`,
      };
    }
  }

  async generateLandingPage(campaign) {
    try {
      const prompt = [
        'You are a compliant higher-education marketing copywriter for Connected University.',
        'NEVER promise guaranteed admission, acceptance, job, salary, or placement.',
        'Return strict JSON with keys: heroHeading, subheading, programIntroduction, benefits (array of 4 short strings), ctaLabel, ctaNote, footer.',
        `Event: ${campaign.title} (${campaign.eventType})`,
        `Program: ${campaign.program}`,
        `Date/Time: ${campaign.eventDate} ${campaign.eventTime} ${campaign.timezone}`,
        `Audience: ${campaign.audience}`,
        `Description: ${campaign.description || 'N/A'}`,
      ].join('\n');

      const parsed = await this._callGemini(prompt);
      if (!parsed.heroHeading || !parsed.subheading || !parsed.programIntroduction || !Array.isArray(parsed.benefits)) {
        throw new Error('Incomplete landing page JSON from Gemini');
      }

      const templateBase = await this.fallback.generateLandingPage(campaign);
      return {
        content: {
          ...templateBase.content,
          heroHeading: String(parsed.heroHeading).trim(),
          subheading: String(parsed.subheading).trim(),
          programIntroduction: String(parsed.programIntroduction).trim(),
          benefits: parsed.benefits.map((b) => String(b).trim()).filter(Boolean).slice(0, 6),
          ctaLabel: String(parsed.ctaLabel || templateBase.content.ctaLabel).trim(),
          ctaNote: String(parsed.ctaNote || templateBase.content.ctaNote).trim(),
          footer: String(parsed.footer || templateBase.content.footer).trim(),
        },
        generatedBy: this.name,
        fallbackUsed: false,
        generationNote: `Generated via Gemini (${this.model}).`,
      };
    } catch (err) {
      const fb = await this.fallback.generateLandingPage(campaign);
      return {
        ...fb,
        fallbackUsed: true,
        generationNote: `Gemini unavailable (${err.message}); fell back to TemplateGenerator.`,
      };
    }
  }

  async generateRegistrationForm(campaign) {
    // Registration forms use structured compliance-critical fields;
    // delegate directly to TemplateGenerator to guarantee schema integrity & unchecked consent.
    const fb = await this.fallback.generateRegistrationForm(campaign);
    return {
      ...fb,
      generationNote: 'Generated using compliance-safe form template (explicit optional consent enforced).',
    };
  }
}
