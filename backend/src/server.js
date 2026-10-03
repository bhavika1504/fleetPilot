const http = require('http');
const { Server } = require('socket.io');
const { createApp } = require('./app');
const { loadEnv } = require('./config/env');
const { connectDatabase } = require('./config/db');
const logger = require('./utils/logger');

async function start() {
  const env = loadEnv();
  await connectDatabase(env.mongoUri);
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: env.clientOrigin, credentials: true } });
  app.set('io', io);
  io.on('connection', socket => {
    socket.on('vehicle:subscribe', vehicleId => { if (typeof vehicleId === 'string') socket.join(`vehicle:${vehicleId}`); });
  });
  server.listen(env.port, () => logger.info(`FleetPilot API listening on ${env.port}`));
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  return { app, server, io };
}
if (require.main === module) start().catch(err => { logger.error('Startup failed', err); process.exit(1); });
module.exports = { start };
