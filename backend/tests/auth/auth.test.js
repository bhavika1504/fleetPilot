const request = require('supertest');

describe('API CORS configuration', () => {
  let app;

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.CORS_ORIGINS = 'https://fleet-pilot-weld.vercel.app';
    app = require('../../src/app').createApp();
  });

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
