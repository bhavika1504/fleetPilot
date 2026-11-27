const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { createApp } = require('./app');
const { loadEnv } = require('./config/env');
const { connectDatabase } = require('./config/db');
const logger = require('./utils/logger');
const Location = require('./modules/tracking/location.model');
const Vehicle = require('./modules/vehicles/vehicle.model');

async function start() {
  const env = loadEnv();
  await connectDatabase(env.mongoUri);
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: env.clientOrigin || 'http://localhost:4200',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });
  app.set('io', io);

  io.use((socket, next) => {
    const raw = socket.handshake.auth?.token || socket.handshake.headers?.authorization || '';
    const token = String(raw).replace(/^Bearer\s+/i, '').trim();
    if (!token) return next(new Error('Authentication required'));
    try {
      socket.user = jwt.verify(token, env.jwtSecret);
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', socket => {
    socket.on('vehicle:subscribe', vehicleId => {
      if (typeof vehicleId === 'string') socket.join(`vehicle:${vehicleId}`);
    });

    socket.on('location:update', async data => {
      try {
        const { vehicleId, lat, lng, speed = 0, heading = 0, timestamp } = data || {};
        if (!vehicleId || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return;
        const numLat = Number(lat);
        const numLng = Number(lng);
        const numSpeed = Number(speed) || 0;
        const status = numSpeed > 2 ? 'moving' : numSpeed > 0 ? 'idle' : 'stopped';
        const recordedAt = timestamp ? new Date(timestamp) : new Date();

        const [location, vehicle] = await Promise.all([
          Location.findOneAndUpdate(
            { vehicle: vehicleId },
            { vehicle: vehicleId, latitude: numLat, longitude: numLng, speed: numSpeed, heading: Number(heading) || 0, status, recordedAt },
            { new: true, upsert: true, runValidators: true }
          ),
          Vehicle.findById(vehicleId).select('registrationNumber plateNumber').lean()
        ]);

        const plate = vehicle?.registrationNumber || vehicle?.plateNumber || String(vehicleId);
        const payload = {
          vehicleId: String(vehicleId),
          plate,
          plateNumber: plate,
          lat: location.latitude,
          lng: location.longitude,
          speed: location.speed,
          heading: location.heading,
          status,
          timestamp: recordedAt.toISOString(),
          lastUpdated: recordedAt.toISOString()
        };

        io.emit('location:broadcast', payload);
        io.emit('vehicle:location', payload);
      } catch (err) {
        logger.error('Failed to process location:update', err);
      }
    });
  });

  server.listen(env.port, () => logger.info(`FleetPilot API listening on ${env.port}`));
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  return { app, server, io };
}

if (require.main === module) start().catch(err => { logger.error('Startup failed', err); process.exit(1); });
module.exports = { start };
