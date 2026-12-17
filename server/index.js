const { createApp } = require('./app');
const { createAccounts } = require('./accounts');
const { registerPractice } = require('./practice');
const { mathClient } = require('./math');
const store = require('./store');

async function start() {
  const port = Number(process.env.PORT || 3000);
  const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5174';
  const mathUrl = process.env.MATH_SERVICE_URL || 'http://localhost:8000';
  const math = mathClient(mathUrl);
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32 || secret.startsWith('replace-')) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes.');
  }
  await store.initialize(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/calculus_lab');
  const accounts = createAccounts({ secret, secure: process.env.COOKIE_SECURE === 'true', store });
  const app = createApp({
    async readiness() {
      const [health] = await Promise.all([
        fetch(new URL('/health', mathUrl), { signal: AbortSignal.timeout(2000) }),
        store.ping(),
      ]);
      if (!health.ok || (await health.json()).status !== 'ok') throw new Error('Math unavailable');
    },
    math,
    origin,
    trustProxy: Number(process.env.TRUST_PROXY || 0),
    saveSolve: accounts.saveSolve,
    configure: (app) => {
      accounts.register(app);
      registerPractice(app, { math, secret, identify: accounts.identify, record: store.record });
    },
  });
  app.listen(port, '0.0.0.0', () => console.log('Calculus Lab API listening on', port));
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
