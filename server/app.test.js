const request = require('supertest');
const { createApp } = require('./app');

test('validates and forwards a solve request', async () => {
  const math = jest.fn().mockResolvedValue({ latex: '2x', steps: [], graph: {} });
  const app = createApp({ math });
  const problem = { topic: 'derivatives', expression: 'x^2' };
  await request(app).post('/api/solve').send(problem).expect(200);
  expect(math).toHaveBeenCalledWith('/solve', problem);
  await request(app)
    .post('/api/solve')
    .send({ ...problem, order: 70 })
    .expect(422);
  expect(math).toHaveBeenCalledTimes(1);
});

test('blocks an unexpected cross-origin request', async () => {
  await request(createApp({ math: jest.fn() }))
    .post('/api/solve')
    .set('Origin', 'https://example.test')
    .send({})
    .expect(403);
});

test('serves a health response with security headers', async () => {
  const response = await request(createApp({ math: jest.fn() }))
    .get('/api/health')
    .expect(200);
  expect(response.body).toEqual({ status: 'ok' });
  expect(response.headers['x-content-type-options']).toBe('nosniff');
});

test('reports unavailable dependencies and recovers without restarting Express', async () => {
  const readiness = jest.fn().mockRejectedValueOnce(new Error('private connection details'));
  const app = createApp({ math: jest.fn(), readiness });
  const unavailable = await request(app).get('/api/health').expect(503);
  expect(unavailable.body.error).toBe('Waiting for the database or math service.');
  await request(app).get('/api/health').expect(200);
  expect(readiness).toHaveBeenCalledTimes(2);
});

test.each(['127.0.0.1', '[::1]', '192.168.100.131', '10.0.0.1', '172.20.0.3'])(
  'accepts same-origin local requests from %s',
  async (ip) => {
    const host = ip + ':8080';
    await request(createApp({ origin: 'http://localhost:8080' }))
      .post('/api/solve')
      .set('Host', host)
      .set('Origin', 'http://' + host)
      .send({})
      .expect(422);
  },
);

test.each([
  ['localhost:8080', '192.168.100.131:8080', 'http://localhost:8080'],
  ['192.168.100.131:8080', '192.168.100.131:5174', 'http://localhost:8080'],
  ['192.168.100.131:8080', '192.168.100.131:8080', 'https://lab.example.org'],
  ['untrusted.example:8080', 'untrusted.example:8080', 'http://localhost:8080'],
])('rejects invalid host %s and origin %s for %s', async (host, source, origin) => {
  await request(createApp({ origin }))
    .post('/api/solve')
    .set('Host', host)
    .set('Origin', 'http://' + source)
    .send({})
    .expect(403);
});
