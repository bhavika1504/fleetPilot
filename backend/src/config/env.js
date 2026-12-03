const dotenv = require('dotenv');
dotenv.config();

function loadEnv() {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production');
  }

  const defaultOrigins = [
    'http://localhost:4200',
    'https://fleet-pilot-weld.vercel.app',
    'https://fleet-pilot-one.vercel.app'
  ];
  const configuredOrigins = [process.env.CLIENT_ORIGIN, process.env.CORS_ORIGINS]
    .filter(Boolean)
    .flatMap(value => value.split(','));
  const clientOrigins = [...new Set([...defaultOrigins, ...configuredOrigins].map(origin => origin.trim()).filter(Boolean))];

  return {
    port,
    mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/fleetpilot',
    jwtSecret: process.env.JWT_SECRET || 'development-only-change-me',
    clientOrigins,
    nodeEnv: process.env.NODE_ENV || 'development',
    geminiApiKey: String(process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim()
  };
}

module.exports = { loadEnv };
