const dotenv = require('dotenv');
dotenv.config();

function loadEnv() {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production');
  }
  return { port, mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/fleetpilot', jwtSecret: process.env.JWT_SECRET || 'development-only-change-me', clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:4200', nodeEnv: process.env.NODE_ENV || 'development' };
}
module.exports = { loadEnv };
