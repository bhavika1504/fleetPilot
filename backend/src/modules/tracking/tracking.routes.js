const router = require('express').Router();
const controller = require('./tracking.controller');
const { requireAuth } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');

router.get('/vehicles', requireAuth, controller.listLocations);
router.get('/vehicles/status', requireAuth, controller.listLocations);
router.post('/location', requireAuth, controller.updateLocation);
router.get('/geofences', requireAuth, controller.listGeofences);
router.post('/geofences', requireAuth, requireRole('admin', 'manager'), controller.createGeofence);
router.patch('/geofences/:id', requireAuth, requireRole('admin', 'manager'), controller.updateGeofence);
router.delete('/geofences/:id', requireAuth, requireRole('admin', 'manager'), controller.deleteGeofence);

module.exports = router;
