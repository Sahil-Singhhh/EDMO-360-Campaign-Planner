import dotenv from 'dotenv';

dotenv.config();

const requiredInProd = ['MONGODB_URI', 'JWT_SECRET'];

export function validateEnv() {
  if (process.env.NODE_ENV === 'production') {
    const missing = requiredInProd.filter((key) => !process.env[key]);
    if (missing.length > 0) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
  }
}

export const env = {
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get mongodbUri() {
    return process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edmo360';
  },
  get jwtSecret() {
    return process.env.JWT_SECRET || 'dev-only-edmo360-secret-change-in-production';
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '8h';
  },
  get frontendUrls() {
    return (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
  },
  get textGeneratorProvider() {
    return (process.env.TEXT_GENERATOR_PROVIDER || 'template').toLowerCase();
  },
  get geminiApiKey() {
    return process.env.GEMINI_API_KEY || '';
  },
  get geminiModel() {
    return process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  },
  get isProduction() {
    return process.env.NODE_ENV === 'production';
  },
  get isTest() {
    return process.env.NODE_ENV === 'test';
  },
};
