const request = require('supertest');
const jwt = require('jsonwebtoken');

const Vehicle = require('../../src/modules/vehicles/vehicle.model');
const Driver = require('../../src/modules/drivers/driver.model');
const { createApp } = require('../../src/app');
const { loadEnv } = require('../../src/config/env');

describe('Vehicles API', () => {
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
    const res = await request(app).get('/api/vehicles');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('lists vehicles with status, search and limit filters', async () => {
    const mockRows = [{ _id: 'v1', registrationNumber: 'MH12AB1234', make: 'Tata', model: 'Ace', status: 'available' }];
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockRows)
    };
    const findSpy = jest.spyOn(Vehicle, 'find').mockReturnValue(chain);

    const res = await request(app)
      .get('/api/vehicles?status=available&search=MH12&limit=20')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: mockRows, message: 'Vehicles loaded' });
    expect(findSpy).toHaveBeenCalledWith(expect.objectContaining({
      status: 'available',
      $or: expect.any(Array)
    }));
    expect(chain.limit).toHaveBeenCalledWith(20);
  });

  test('creates a vehicle and syncs plateNumber with registrationNumber', async () => {
    const payload = {
      registrationNumber: 'MH12CD5678',
      make: 'Ashok Leyland',
      model: 'Dost',
      year: 2024,
      type: 'truck',
      fuelType: 'diesel'
    };
    const createSpy = jest.spyOn(Vehicle, 'create').mockResolvedValue({ _id: 'v2', ...payload, plateNumber: 'MH12CD5678', status: 'available' });

    const res = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({
      registrationNumber: 'MH12CD5678',
      plateNumber: 'MH12CD5678'
    }));
  });

  test('gets, updates and deletes a vehicle', async () => {
    jest.spyOn(Vehicle, 'findById').mockReturnValue({ populate: jest.fn().mockResolvedValue({ _id: 'v1', registrationNumber: 'MH12AB1234' }) });
    const getRes = await request(app).get('/api/vehicles/v1').set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.registrationNumber).toBe('MH12AB1234');

    jest.spyOn(Vehicle, 'findByIdAndUpdate').mockReturnValue({ populate: jest.fn().mockResolvedValue({ _id: 'v1', status: 'maintenance' }) });
    const putRes = await request(app)
      .put('/api/vehicles/v1')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'maintenance' });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.status).toBe('maintenance');

    jest.spyOn(Vehicle, 'findByIdAndDelete').mockResolvedValue({ _id: 'v1', driver: 'd1' });
    const clearSpy = jest.spyOn(Driver, 'findByIdAndUpdate').mockResolvedValue({});
    const delRes = await request(app).delete('/api/vehicles/v1').set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(clearSpy).toHaveBeenCalledWith('d1', { assignedVehicle: null });
  });
});
