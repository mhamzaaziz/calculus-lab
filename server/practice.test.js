const request = require('supertest');
const { createApp } = require('./app');
const { registerPractice } = require('./practice');

test('generates a timed quiz and verifies only the signed problem', async () => {
  const math = jest.fn().mockResolvedValue({ correct: true, solution: { steps: [] } });
  const app = createApp({
    math,
    configure: (app) => registerPractice(app, { math, secret: 'test-key-used-only-by-the-api-tests' }),
  });
  const generated = await request(app)
    .post('/api/practice/generate')
    .send({ topic: 'derivatives', difficulty: 'advanced', mode: 'quiz' })
    .expect(200);
  expect(generated.body.problems).toHaveLength(5);
  expect(generated.body.expiresAt).toBeGreaterThan(Date.now());
  const { problem, token } = generated.body.problems[0];
  await request(app).post('/api/practice/check').send({ token, answer: 'x' }).expect(200);
  expect(math).toHaveBeenCalledWith('/verify', { ...problem, answer: 'x' });
  await request(app)
    .post('/api/practice/check')
    .send({ token: token + 'bad', answer: 'x' })
    .expect(422);
  expect(math).toHaveBeenCalledTimes(1);
});
