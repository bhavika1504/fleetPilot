const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { loadEnv } = require('../src/config/env');
const { connectDatabase } = require('../src/config/db');
const User = require('../src/modules/auth/user.model');

async function run() {
  const env = loadEnv();
  const email = String(process.env.ADMIN_EMAIL || 'admin@fleetpilot.com').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || 'Admin@123');

  await connectDatabase(env.mongoUri);
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.role = 'admin';
    existing.active = true;
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Upgraded existing user ${email} to admin.`);
  } else {
    await User.create({
      name: 'FleetPilot Admin',
      email,
      passwordHash,
      role: 'admin',
      active: true
    });
    console.log(`Created admin user ${email}.`);
  }

  await mongoose.disconnect();
}

run().catch(async err => {
  console.error('Failed to create admin user:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
