const request = require('supertest');
const { createApp } = require('./app');
const { createAccounts } = require('./accounts');

test('authenticates with an HTTP-only cookie and protects saved problems', async () => {
  const userId = 'a'.repeat(24);
  const itemId = 'b'.repeat(24);
  const store = {
    createUser: jest.fn(async (email, passwordHash) => ({ email, passwordHash, _id: userId })),
    saveSolve: jest.fn(async () => itemId),
    favorite: jest.fn(async () => true),
    history: jest.fn(async () => ({ items: [], hasMore: false })),
  };
  const accounts = createAccounts({ secret: 'account-test-key-at-least-32-bytes-long', store });
  const math = jest.fn(async () => ({ latex: '2x' }));
  const app = createApp({ math, configure: accounts.register, saveSolve: accounts.saveSolve });
  const agent = request.agent(app);
  await agent.get('/api/history').expect(401);
  const credentials = { email: 'Student@example.com', password: 'a very long password' };
  const registration = await agent.post('/api/auth/register').send(credentials).expect(201);
  expect(registration.headers['set-cookie'][0]).toContain('HttpOnly');
  expect(registration.body).toEqual({ user: { email: 'student@example.com' } });
  expect(store.createUser.mock.calls[0][1]).toMatch(/^\$2[ab]\$12\$/);
  const solve = await agent
    .post('/api/solve')
    .send({ topic: 'derivatives', expression: 'x^2' })
    .expect(200);
  expect(solve.body.historyId).toBe(itemId);
  await agent
    .patch('/api/history/' + itemId + '/favorite')
    .send({ favorite: true })
    .expect(200);
  expect(store.favorite).toHaveBeenCalledWith(userId, itemId, true);
  await agent.post('/api/auth/logout').expect(200);
  await agent.get('/api/history').expect(401);
});
