const path = require('path');
const jwt = require('jsonwebtoken');
const { loadEnv } = require('../src/config/env');
const { connectDatabase } = require('../src/config/db');
const Vehicle = require('../src/modules/vehicles/vehicle.model');

let ioClient;
try {
  ({ io: ioClient } = require('socket.io-client'));
} catch {
  ({ io: ioClient } = require(path.resolve(__dirname, '../../frontend/node_modules/socket.io-client')));
}

// Loop waypoints around Mumbai
const MUMBAI_LOOP = [
  { lat: 18.9388, lng: 72.8354 }, // Marine Drive
  { lat: 19.0022, lng: 72.8286 }, // Worli
  { lat: 19.0178, lng: 72.8478 }, // Dadar
  { lat: 19.0596, lng: 72.8295 }, // Bandra
  { lat: 19.0653, lng: 72.8685 }, // BKC
  { lat: 19.1136, lng: 72.8697 }, // Andheri
  { lat: 19.1176, lng: 72.9060 }, // Powai
  { lat: 19.0760, lng: 72.8777 }  // Kurla
];

async function run() {
  const env = loadEnv();
  await connectDatabase(env.mongoUri);
  const vehicles = await Vehicle.find().select('_id registrationNumber plateNumber').lean();
  if (vehicles.length === 0) {
    console.log('No vehicles found in database. Add at least one vehicle first.');
    process.exit(0);
  }

  const socketUrl = `http://localhost:${env.port}`;
  const token = jwt.sign(
    { sub: 'simulator', role: 'admin', email: 'simulator@fleetpilot.local' },
    env.jwtSecret,
    { expiresIn: '2h' }
  );
  const socket = ioClient(socketUrl, { auth: { token }, transports: ['websocket', 'polling'] });

  const state = vehicles.map((v, idx) => ({
    vehicleId: String(v._id),
    plate: v.registrationNumber || v.plateNumber || String(v._id),
    step: idx % MUMBAI_LOOP.length
  }));

  socket.on('connect', () => {
    console.log(`Tracking simulator connected to ${socketUrl} for ${state.length} vehicle(s)`);
  });

  const emitAll = () => {
    for (const item of state) {
      const pt = MUMBAI_LOOP[item.step];
      const jitterLat = (Math.random() - 0.5) * 0.002;
      const jitterLng = (Math.random() - 0.5) * 0.002;
      const speed = Math.round(28 + Math.random() * 32);
      const payload = {
        vehicleId: item.vehicleId,
        lat: Number((pt.lat + jitterLat).toFixed(6)),
        lng: Number((pt.lng + jitterLng).toFixed(6)),
        speed,
        timestamp: new Date().toISOString()
      };
      socket.emit('location:update', payload);
      item.step = (item.step + 1) % MUMBAI_LOOP.length;
    }
  };

  setInterval(emitAll, 3000);
}

run().catch(err => {
  console.error('Simulator failed:', err);
  process.exit(1);
});
