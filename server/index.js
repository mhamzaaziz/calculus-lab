const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { createApp } = require('./app');
const { createAccounts } = require('./accounts');
const { registerPractice } = require('./practice');
const { mathClient, failure } = require('./math');
const store = require('./store');

if (!process.env.VERCEL && !process.env.JWT_SECRET) {
  const rootEnv = path.resolve(__dirname, '../.env');
  if (fs.existsSync(rootEnv)) {
    process.loadEnvFile(rootEnv);
  }
}

function resolveOrigins() {
  const origins = [];
  if (process.env.CLIENT_ORIGIN) {
    origins.push(
      ...process.env.CLIENT_ORIGIN.split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    );
  }
  if (process.env.VERCEL) {
    for (const host of [
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_URL,
    ]) {
      if (host) origins.push(host.startsWith('http') ? host : `https://${host}`);
    }
  }
  return origins.length ? origins : ['http://localhost:5174'];
}

function createServerApp() {
  const mathUrl = process.env.MATH_SERVICE_URL || 'http://localhost:8000';
  const math = mathClient(mathUrl);
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32 || secret.startsWith('replace-')) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes.');
  }
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/calculus_lab';
  const secureCookie =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : process.env.VERCEL === '1';
  const trustProxy =
    process.env.TRUST_PROXY !== undefined
      ? Number(process.env.TRUST_PROXY)
      : process.env.VERCEL === '1'
        ? 1
        : 0;

  const accounts = createAccounts({ secret, secure: secureCookie, store });
  const mathHealthUrl = new URL('health', mathUrl.endsWith('/') ? mathUrl : `${mathUrl}/`);

  async function ensureDb() {
    try {
      await store.initialize(mongoUri);
    } catch {
      throw failure(503, 'Waiting for the database. Please retry shortly.');
    }
  }

  const app = createApp({
    async readiness() {
      const [health] = await Promise.all([
        fetch(mathHealthUrl, { signal: AbortSignal.timeout(process.env.VERCEL ? 10000 : 2000) }),
        store.initialize(mongoUri).then(() => store.ping()),
      ]);
      if (!health.ok || (await health.json()).status !== 'ok') throw new Error('Math unavailable');
    },
    ensureReady: ensureDb,
    math,
    origin: resolveOrigins(),
    trustProxy,
    saveSolve: accounts.saveSolve,
    configure: (innerApp) => {
      accounts.register(innerApp);
      registerPractice(innerApp, { math, secret, identify: accounts.identify, record: store.record });
    },
  });

  return { app, ensureDb };
}

function getExportedApp() {
  try {
    return createServerApp().app;
  } catch (error) {
    console.error(error.message);
    const fallback = express();
    fallback.use((_req, res) => {
      res.status(500).json({ error: 'Server configuration error. Check environment variables.' });
    });
    return fallback;
  }
}

const isDirectRun = require.main === module && !process.env.VERCEL;

if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  (async () => {
    const { app, ensureDb } = createServerApp();
    await ensureDb();
    app.listen(port, '0.0.0.0', () => console.log('Calculus Lab API listening on', port));
  })().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = isDirectRun ? { createServerApp } : getExportedApp();
