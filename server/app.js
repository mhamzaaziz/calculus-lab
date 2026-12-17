const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const { problem, failure } = require('./math');
const { isIPv4 } = require('node:net');

function localAlias(req, configured) {
  if (configured.protocol !== 'http:' || configured.hostname !== 'localhost') return false;
  const host = req.headers.host;
  if (!host || req.headers.origin !== 'http://' + host) return false;
  const suffix = configured.port ? ':' + configured.port : '';
  if (!host.endsWith(suffix)) return false;
  const ip = host.slice(0, host.length - suffix.length);
  if (ip === '[::1]') return true;
  return isIPv4(ip) && /^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

function parseOrigins(origin) {
  const list = Array.isArray(origin) ? origin : String(origin).split(',');
  return list
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => new URL(/^https?:\/\//.test(item) ? item : `https://${item}`));
}

function createApp({
  math,
  origin = 'http://localhost:5174',
  configure,
  saveSolve,
  trustProxy = 0,
  readiness,
  ensureReady,
}) {
  const app = express();
  const configuredList = parseOrigins(origin);
  const allowedOrigins = new Set(configuredList.map((entry) => entry.origin));
  app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const requestOrigin = req.headers.origin;
    if (
      requestOrigin &&
      !allowedOrigins.has(requestOrigin) &&
      !configuredList.some((configured) => localAlias(req, configured))
    ) {
      return next(failure(403, 'This request origin is not allowed.'));
    }
    next();
  });
  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin || allowedOrigins.has(requestOrigin)) {
          return callback(null, true);
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '12kb' }));
  app.use(cookieParser());
  app.get('/api/health', async (_req, res) => {
    try {
      await readiness?.();
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ error: 'Waiting for the database or math service.' });
    }
  });

  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 90,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests. Try again in a minute.' },
    }),
  );
  if (ensureReady) {
    app.use('/api', async (_req, _res, next) => {
      await ensureReady();
      next();
    });
  }
  app.post('/api/solve', async (req, res) => {
    const nextProblem = problem.parse(req.body);
    const solution = await math('/solve', nextProblem);
    const historyId = await saveSolve?.(req, nextProblem, solution);
    res.json(historyId ? { ...solution, historyId } : solution);
  });

  configure?.(app);
  app.use((_req, _res, next) => next(failure(404, 'Endpoint not found.')));
  app.use((error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      return res.status(422).json({ error: error.issues[0].message });
    }
    const status = error.status || 500;
    if (status === 500) console.error(error);
    res
      .status(status)
      .json({ error: status === 500 ? 'Something went wrong. Please retry.' : error.message });
  });
  return app;
}

module.exports = { createApp };
