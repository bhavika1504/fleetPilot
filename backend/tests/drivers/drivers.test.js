const request = require('supertest');
const jwt = require('jsonwebtoken');

const Driver = require('../../src/modules/drivers/driver.model');
const Vehicle = require('../../src/modules/vehicles/vehicle.model');
const { createApp } = require('../../src/app');
const { loadEnv } = require('../../src/config/env');

describe('Drivers API', () => {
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
    const res = await request(app).get('/api/drivers');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('lists drivers with search, status and limit filters', async () => {
    const mockRows = [{ _id: 'd1', name: 'Alice', licenseNumber: 'DL-101', status: 'available' }];
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockRows)
    };
    const findSpy = jest.spyOn(Driver, 'find').mockReturnValue(chain);

    const res = await request(app)
      .get('/api/drivers?status=available&search=Ali&limit=10')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: mockRows, message: 'Drivers loaded' });
    expect(findSpy).toHaveBeenCalledWith(expect.objectContaining({
      status: 'available',
      $or: expect.any(Array)
    }));
    expect(chain.limit).toHaveBeenCalledWith(10);
  });

  test('creates a driver', async () => {
    const payload = { name: 'Bob', licenseNumber: 'DL-202', licenseExpiry: '2028-01-01', phone: '555-1234' };
    jest.spyOn(Driver, 'create').mockResolvedValue({ _id: 'd2', ...payload, status: 'available' });

    const res = await request(app)
      .post('/api/drivers')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Bob');
  });

  test('gets, updates and deletes a driver', async () => {
    jest.spyOn(Driver, 'findById').mockReturnValue({ populate: jest.fn().mockResolvedValue({ _id: 'd1', name: 'Alice' }) });
    const getRes = await request(app).get('/api/drivers/d1').set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.name).toBe('Alice');

    jest.spyOn(Driver, 'findByIdAndUpdate').mockReturnValue({ populate: jest.fn().mockResolvedValue({ _id: 'd1', name: 'Alice Updated' }) });
    const putRes = await request(app)
      .put('/api/drivers/d1')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Alice Updated' });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.name).toBe('Alice Updated');

    jest.spyOn(Driver, 'findByIdAndDelete').mockResolvedValue({ _id: 'd1', assignedVehicle: null });
    const delRes = await request(app).delete('/api/drivers/d1').set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.message).toBe('Driver deleted');
  });

  test('assigns a vehicle to a driver via PATCH /:id/assign', async () => {
    const driverDoc = { _id: 'd1', assignedVehicle: null, save: jest.fn().mockResolvedValue(true) };
    const vehicleDoc = { _id: 'v1', plateNumber: 'MH12AB1234', driver: null, save: jest.fn().mockResolvedValue(true) };
    const populatedDriver = { _id: 'd1', name: 'Alice', assignedVehicle: { _id: 'v1', plateNumber: 'MH12AB1234' } };

    jest.spyOn(Driver, 'findById')
      .mockResolvedValueOnce(driverDoc)
      .mockReturnValueOnce({ populate: jest.fn().mockResolvedValue(populatedDriver) });
    jest.spyOn(Vehicle, 'findById').mockResolvedValue(vehicleDoc);

    const res = await request(app)
      .patch('/api/drivers/d1/assign')
      .set('Authorization', `Bearer ${token}`)
      .send({ vehicleId: 'v1' });

    expect(res.status).toBe(200);
    expect(driverDoc.assignedVehicle).toBe('v1');
    expect(vehicleDoc.driver).toBe('d1');
    expect(res.body.data.assignedVehicle.plateNumber).toBe('MH12AB1234');
  });
});
