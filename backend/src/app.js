const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { loadEnv } = require('./config/env');
const { notFound, errorHandler } = require('./middleware/error.middleware');

function createApp() {
  const app = express();
  const env = loadEnv();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: (origin, callback) => callback(null, !origin || env.clientOrigins.includes(origin)), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));
  app.get('/api/health', (req, res) => res.json({ success: true, data: { status: 'ok', service: 'fleetpilot-api', timestamp: new Date().toISOString() }, message: 'Healthy' }));
  const modules = [
    ['auth', './modules/auth/auth.routes'], ['vehicles', './modules/vehicles/vehicle.routes'], ['drivers', './modules/drivers/driver.routes'],
    ['trips', './modules/trips/trip.routes'], ['tracking', './modules/tracking/tracking.routes'], ['routes', './modules/routes-optimization/route.routes'],
    ['maintenance', './modules/maintenance/maintenance.routes'], ['fuel-expense', './modules/fuel-expense/fuel.routes'], ['expenses', './modules/fuel-expense/expense.routes'],
    ['analytics', './modules/analytics/analytics.routes'], ['dashboard', './modules/analytics/dashboard.routes'], ['admin', './modules/admin/admin.routes'], ['notifications', './modules/notifications/notification.routes']
  ];
  for (const [path, routerPath] of modules) {
    try {
      const router = require(routerPath);
      if (typeof router === 'function') app.use(`/api/${path}`, router);
    } catch (err) {
      if (err.code !== 'MODULE_NOT_FOUND') throw err;
    }
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
