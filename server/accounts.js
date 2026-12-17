const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const { failure } = require('./math');

const credentials = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((value) => value.toLowerCase()),
    password: z
      .string()
      .min(1)
      .max(72)
      .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be at most 72 UTF-8 bytes.'),
  })
  .strict();

function createAccounts({ secret, secure = false, store }) {
  const cookie = 'calculus_session';
  const scope = { algorithm: 'HS256', issuer: 'calculus-lab', audience: 'calculus-account' };
  const flags = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  const dummyHash = bcrypt.hashSync('invalid-account-placeholder', 12);

  function identify(req) {
    const token = req.cookies[cookie];
    if (!token) return null;
    try {
      const { sub } = jwt.verify(token, secret, {
        algorithms: [scope.algorithm],
        issuer: scope.issuer,
        audience: scope.audience,
      });
      return typeof sub === 'string' && /^[a-f\d]{24}$/i.test(sub) ? sub : null;
    } catch {
      return null;
    }
  }

  function requireUser(req) {
    const user = identify(req);
    if (!user) throw failure(401, 'Sign in to access your progress.');
    return user;
  }

  function sendSession(res, user, status = 200) {
    const token = jwt.sign({}, secret, { ...scope, subject: String(user._id), expiresIn: '7d' });
    res.cookie(cookie, token, { ...flags, maxAge: 7 * 24 * 3600_000 });
    res.status(status).json({ user: { email: user.email } });
  }

  function register(app) {
    const throttle = rateLimit({
      windowMs: 15 * 60_000,
      limit: 15,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
    });
    app.post('/api/auth/register', throttle, async (req, res) => {
      const { email, password } = credentials.parse(req.body);
      if (password.length < 12) throw failure(422, 'Use at least 12 characters for your password.');
      const hash = await bcrypt.hash(password, 12);
      try {
        sendSession(res, await store.createUser(email, hash), 201);
      } catch (error) {
        if (error.code === 11000) throw failure(409, 'An account already uses this email.');
        throw error;
      }
    });
    app.post('/api/auth/login', throttle, async (req, res) => {
      const { email, password } = credentials.parse(req.body);
      const user = await store.findUserByEmail(email);
      const valid = await bcrypt.compare(password, user?.passwordHash || dummyHash);
      if (!user || !valid) throw failure(401, 'Email or password is incorrect.');
      sendSession(res, user);
    });
    app.get('/api/auth/me', async (req, res) => {
      const id = identify(req);
      const user = id ? await store.findUserById(id) : null;
      res.json({ user: user ? { email: user.email } : null });
    });
    app.post('/api/auth/logout', (_req, res) => {
      res.clearCookie(cookie, flags);
      res.json({ user: null });
    });
    app.get('/api/history', async (req, res) => {
      const owner = requireUser(req);
      const filter = z
        .object({
          favorites: z.enum(['true', 'false']).optional(),
          page: z.coerce.number().int().min(1).max(1000).default(1),
        })
        .strict()
        .parse(req.query);
      res.json(await store.history(owner, filter.favorites === 'true', filter.page));
    });
    app.patch('/api/history/:id/favorite', async (req, res) => {
      const owner = requireUser(req);
      const id = z
        .string()
        .regex(/^[a-f\d]{24}$/i, 'Invalid history ID.')
        .parse(req.params.id);
      const { favorite } = z.object({ favorite: z.boolean() }).strict().parse(req.body);
      if (!(await store.favorite(owner, id, favorite))) throw failure(404, 'Saved problem not found.');
      res.json({ favorite });
    });
    app.get('/api/progress', async (req, res) => res.json(await store.progress(requireUser(req))));
  }

  function saveSolve(req, problem, solution) {
    const owner = identify(req);
    return owner ? store.saveSolve(owner, problem, solution) : null;
  }

  return { register, identify, saveSolve };
}
module.exports = { createAccounts };
