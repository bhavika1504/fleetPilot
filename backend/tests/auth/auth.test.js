const request = require('supertest');
const bcrypt = require('bcryptjs');
const User = require('../../src/modules/auth/user.model');
const { createApp } = require('../../src/app');

let app;

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.CORS_ORIGINS = 'https://fleet-pilot-weld.vercel.app';
  app = createApp();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Auth API', () => {
  test('rejects registration with short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'test@fleetpilot.test', password: '123' });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  test('registers a new user and issues tokens', async () => {
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-pw');
    jest.spyOn(User.prototype, 'save').mockResolvedValue(true);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'test@fleetpilot.test', password: 'Password123!' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.email).toBe('test@fleetpilot.test');
  });

  test('logs in a valid user and returns accessToken', async () => {
    const userDoc = {
      _id: 'u1',
      name: 'Manager',
      email: 'mgr@fleetpilot.test',
      role: 'manager',
      passwordHash: 'hashed-pw',
      save: jest.fn().mockResolvedValue(true)
    };
    jest.spyOn(User, 'findOne').mockReturnValue({ select: jest.fn().mockResolvedValue(userDoc) });
    jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'mgr@fleetpilot.test', password: 'Password123!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.role).toBe('manager');
  });

  test('rejects login with invalid password', async () => {
    const userDoc = { _id: 'u1', passwordHash: 'hashed-pw' };
    jest.spyOn(User, 'findOne').mockReturnValue({ select: jest.fn().mockResolvedValue(userDoc) });
    jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'mgr@fleetpilot.test', password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('API CORS configuration', () => {
  test('allows the configured Vercel frontend origin with credentials', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://fleet-pilot-weld.vercel.app');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('https://fleet-pilot-weld.vercel.app');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  test('does not grant CORS access to an unknown origin', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
