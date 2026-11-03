const request = require('supertest');
const jwt = require('jsonwebtoken');

const Trip = require('../../src/modules/trips/trip.model');
const Driver = require('../../src/modules/drivers/driver.model');
const Vehicle = require('../../src/modules/vehicles/vehicle.model');
const { createApp } = require('../../src/app');
const { loadEnv } = require('../../src/config/env');

describe('Trips API', () => {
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
    const res = await request(app).get('/api/trips');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('lists trips with status filter', async () => {
    const mockRows = [{ _id: 't1', origin: 'Mumbai', destination: 'Pune', status: 'scheduled' }];
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockRows)
    };
    const findSpy = jest.spyOn(Trip, 'find').mockReturnValue(chain);

    const res = await request(app)
      .get('/api/trips?status=scheduled')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: mockRows, message: 'Trips loaded' });
    expect(findSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'scheduled' }));
  });

  test('rejects creating a trip if driver or vehicle is not available', async () => {
    jest.spyOn(Driver, 'findById').mockResolvedValue({ _id: 'd1', status: 'on_duty' });

    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({
        origin: 'Mumbai',
        destination: 'Pune',
        driver: 'd1',
        vehicle: 'v1',
        scheduledStart: '2026-12-03T10:00:00Z'
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('creates a trip when driver and vehicle are available', async () => {
    jest.spyOn(Driver, 'findById').mockResolvedValue({ _id: 'd1', status: 'available' });
    jest.spyOn(Vehicle, 'findById').mockResolvedValue({ _id: 'v1', status: 'available' });
    jest.spyOn(Trip, 'create').mockResolvedValue({ _id: 't1', status: 'scheduled', driver: 'd1', vehicle: 'v1' });
    const populateChain = {
      populate: jest.fn().mockReturnThis()
    };
    populateChain.populate
      .mockReturnValueOnce(populateChain)
      .mockResolvedValueOnce({ _id: 't1', origin: 'Mumbai', destination: 'Pune', status: 'scheduled' });
    jest.spyOn(Trip, 'findById').mockReturnValue(populateChain);

    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({
        origin: 'Mumbai',
        destination: 'Pune',
        driver: 'd1',
        vehicle: 'v1',
        scheduledStart: '2026-12-03T10:00:00Z'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.origin).toBe('Mumbai');
  });

  test('updates driver and vehicle statuses on start and completion', async () => {
    const tripDoc = {
      _id: 't1',
      driver: 'd1',
      vehicle: 'v1',
      status: 'scheduled',
      actualStart: null,
      actualEnd: null,
      save: jest.fn().mockResolvedValue(true)
    };
    const populateChain = { populate: jest.fn() };
    populateChain.populate
      .mockReturnValueOnce(populateChain)
      .mockResolvedValue({ _id: 't1', status: 'in_progress' });

    jest.spyOn(Trip, 'findById')
      .mockResolvedValueOnce(tripDoc)
      .mockReturnValueOnce(populateChain);
    const driverSpy = jest.spyOn(Driver, 'findByIdAndUpdate').mockResolvedValue({});
    const vehicleSpy = jest.spyOn(Vehicle, 'findByIdAndUpdate').mockResolvedValue({});

    const startRes = await request(app)
      .patch('/api/trips/t1/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'in_progress' });

    expect(startRes.status).toBe(200);
    expect(driverSpy).toHaveBeenCalledWith('d1', { status: 'on_duty' });
    expect(vehicleSpy).toHaveBeenCalledWith('v1', { status: 'in_use' });

    populateChain.populate
      .mockReturnValueOnce(populateChain)
      .mockResolvedValue({ _id: 't1', status: 'completed' });
    jest.spyOn(Trip, 'findById')
      .mockResolvedValueOnce(tripDoc)
      .mockReturnValueOnce(populateChain);

    const completeRes = await request(app)
      .patch('/api/trips/t1/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    expect(completeRes.status).toBe(200);
    expect(driverSpy).toHaveBeenCalledWith('d1', { status: 'available' });
    expect(vehicleSpy).toHaveBeenCalledWith('v1', { status: 'available' });
  });
});
