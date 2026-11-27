const request = require('supertest');
const jwt = require('jsonwebtoken');

const Notification = require('../../src/modules/notifications/notification.model');
const Maintenance = require('../../src/modules/maintenance/maintenance.model');
const Driver = require('../../src/modules/drivers/driver.model');
const Trip = require('../../src/modules/trips/trip.model');
const { createApp } = require('../../src/app');
const { loadEnv } = require('../../src/config/env');

describe('Notifications API', () => {
  let app;
  let token;

  beforeAll(() => {
    app = createApp();
    token = jwt.sign({ sub: 'user-1', role: 'manager', email: 'mgr@fleetpilot.test' }, loadEnv().jwtSecret);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/notifications');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('lists notifications after syncing auto-alerts', async () => {
    jest.spyOn(Maintenance, 'find').mockReturnValue({
      populate: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) })
    });
    jest.spyOn(Driver, 'find').mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    jest.spyOn(Trip, 'find').mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    jest.spyOn(Notification, 'bulkWrite').mockResolvedValue({});

    const mockRows = [{ _id: 'n1', type: 'system', title: 'FleetPilot Monitoring Active', read: false }];
    jest.spyOn(Notification, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(mockRows) })
    });

    const res = await request(app).get('/api/notifications').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(mockRows);
  });

  test('marks a notification as read', async () => {
    jest.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue({ _id: 'n1', read: true });

    const res = await request(app)
      .patch('/api/notifications/n1/read')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.read).toBe(true);
  });

  test('soft-dismisses a notification on delete', async () => {
    const spy = jest.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue({ _id: 'n1', dismissed: true, read: true });

    const res = await request(app)
      .delete('/api/notifications/n1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledWith(
      { _id: 'n1', userId: 'user-1' },
      { dismissed: true, read: true },
      { new: true }
    );
  });
});
