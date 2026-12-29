import { env } from '../../config/env.js';
import { TemplateGenerator } from './TemplateGenerator.js';
import { GeminiGenerator } from './GeminiGenerator.js';

export function getTextGenerator() {
  const templateGenerator = new TemplateGenerator();

  if (env.textGeneratorProvider === 'gemini') {
    return new GeminiGenerator({
      apiKey: env.geminiApiKey,
      model: env.geminiModel,
      fallback: templateGenerator,
    });
  }

  return templateGenerator;
}

export function getGeneratorStatus() {
  const configured = env.textGeneratorProvider;
  const geminiReady = configured === 'gemini' && Boolean(env.geminiApiKey);
  return {
    configuredProvider: configured,
    activeProvider: geminiReady ? 'GeminiGenerator' : 'TemplateGenerator',
    geminiKeyConfigured: Boolean(env.geminiApiKey),
    geminiModel: env.geminiModel,
    fallbackEnabled: true,
  };
}
