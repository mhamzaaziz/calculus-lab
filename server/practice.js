const { randomInt, randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { expression, failure, problem, topic } = require('./math');

const generateSchema = z
  .object({
    topic,
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
    mode: z.enum(['practice', 'quiz']).default('practice'),
  })
  .strict();
const checkSchema = z.object({ token: z.string().min(1).max(3500), answer: expression }).strict();

function generate(topic, difficulty) {
  const a = randomInt(2, 9);
  const b = randomInt(2, 7);
  const level = ['beginner', 'intermediate', 'advanced'].indexOf(difficulty);
  const generators = {
    limits: [
      { expression: `${a}*x+${b}`, point: String(b) },
      { expression: `(x^${b}-${a ** b})/(x-${a})`, point: String(a) },
      { expression: `(${a}*x^2+${b})/(${b}*x^2+1)`, point: 'inf' },
    ],
    derivatives: [
      { expression: `${a}*x^${b}` },
      { expression: `sin(${a}*x^${b})` },
      { expression: `x^${b}*exp(${a}*x)`, order: 2 },
    ],
    integrals: [
      { expression: `${a}*x^${b}` },
      { expression: `x*cos(${a}*x^2)` },
      { expression: `x*exp(${a}*x)`, lower: '0', upper: String(randomInt(1, 3)) },
    ],
    derivations: [
      { expression: `x^${a}` },
      { expression: randomInt(2) ? 'sin(x)' : 'exp(x)' },
      { expression: `x^${randomInt(9, 21)}` },
    ],
  };
  return { topic, ...generators[topic][level] };
}

function registerPractice(app, { math, secret, identify = () => null, record }) {
  const audience = 'calculus-practice';
  app.post('/api/practice/generate', (req, res) => {
    const settings = generateSchema.parse(req.body);
    const timed = settings.mode === 'quiz';
    const expiresAt = Date.now() + (timed ? 180_000 : 3_600_000);
    const owner = identify(req);
    const problems = [];
    const seen = new Set();
    const count = timed ? 5 : 1;
    while (problems.length < count) {
      const next = generate(settings.topic, settings.difficulty);
      const key = JSON.stringify(next);
      // Some topics have only two standard formulas at this difficulty.
      if (seen.has(key) && !(settings.topic === 'derivations' && settings.difficulty === 'intermediate'))
        continue;
      seen.add(key);
      const token = jwt.sign(
        { problem: next, owner, deadline: expiresAt, difficulty: settings.difficulty },
        secret,
        { algorithm: 'HS256', audience, jwtid: randomUUID(), expiresIn: timed ? 180 : 3600 },
      );
      problems.push({ problem: next, token });
    }
    res.json({ problems, expiresAt: timed ? expiresAt : null });
  });

  app.post('/api/practice/check', async (req, res) => {
    const { token, answer } = checkSchema.parse(req.body);
    let claims;
    try {
      claims = jwt.verify(token, secret, { algorithms: ['HS256'], audience });
    } catch (error) {
      throw failure(
        error.name === 'TokenExpiredError' ? 410 : 422,
        error.name === 'TokenExpiredError'
          ? 'This practice problem has expired.'
          : 'Generate a new practice problem.',
      );
    }
    if (Date.now() >= claims.deadline) throw failure(410, 'Time is up for this question.');
    const owner = identify(req);
    if (claims.owner !== owner) throw failure(403, 'This question belongs to a different session.');
    const next = problem.parse(claims.problem);
    const result = await math('/verify', { ...next, answer });
    if (owner && record) await record(owner, claims.jti, next.topic, claims.difficulty, result.correct);
    res.json(result);
  });
}

module.exports = { registerPractice };
