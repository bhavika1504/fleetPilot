const request = require('supertest');
const jwt = require('jsonwebtoken');

const FuelLog = require('../../src/modules/fuel-expense/fuel.model');
const Expense = require('../../src/modules/fuel-expense/expense.model');
const { createApp } = require('../../src/app');
const { loadEnv } = require('../../src/config/env');

describe('Fuel & Expense API', () => {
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
    const res = await request(app).get('/api/fuel-expense');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('lists fuel logs', async () => {
    const mockRows = [{ _id: 'f1', liters: 40, pricePerLiter: 100, totalCost: 4000 }];
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockRows)
    };
    jest.spyOn(FuelLog, 'find').mockReturnValue(chain);

    const res = await request(app).get('/api/fuel-expense').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(mockRows);
  });

  test('creates a fuel log', async () => {
    const created = { _id: 'f2', vehicle: 'v1', liters: 25, pricePerLiter: 95, totalCost: 2375 };
    jest.spyOn(FuelLog, 'create').mockResolvedValue(created);
    jest.spyOn(FuelLog, 'findById').mockReturnValue({ populate: jest.fn().mockResolvedValue(created) });

    const res = await request(app)
      .post('/api/fuel-expense')
      .set('Authorization', `Bearer ${token}`)
      .send({ vehicle: 'v1', liters: 25, pricePerLiter: 95, odometer: 12000 });

    expect(res.status).toBe(201);
    expect(res.body.data.totalCost).toBe(2375);
  });

  test('lists and creates other expenses', async () => {
    const mockRows = [{ _id: 'e1', category: 'toll', amount: 250 }];
    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockRows)
    };
    jest.spyOn(Expense, 'find').mockReturnValue(chain);

    const listRes = await request(app).get('/api/expenses').set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual(mockRows);

    const created = { _id: 'e2', vehicle: 'v1', category: 'parking', amount: 120 };
    jest.spyOn(Expense, 'create').mockResolvedValue(created);
    jest.spyOn(Expense, 'findById').mockReturnValue({ populate: jest.fn().mockResolvedValue(created) });

    const createRes = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ vehicle: 'v1', category: 'parking', amount: 120 });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.category).toBe('parking');
  });
});
