/**
 * Abstract TextGenerator contract.
 * All concrete content generation providers (TemplateGenerator, GeminiGenerator)
 * must implement these three methods and return normalized asset payloads.
 */
export class TextGenerator {
  constructor(name) {
    this.name = name || this.constructor.name;
  }

  // eslint-disable-next-line no-unused-vars
  async generateAdCopy(campaign, channel) {
    throw new Error(`${this.name}.generateAdCopy() must be implemented`);
  }

  // eslint-disable-next-line no-unused-vars
  async generateLandingPage(campaign) {
    throw new Error(`${this.name}.generateLandingPage() must be implemented`);
  }

  // eslint-disable-next-line no-unused-vars
  async generateRegistrationForm(campaign) {
    throw new Error(`${this.name}.generateRegistrationForm() must be implemented`);
  }
}
