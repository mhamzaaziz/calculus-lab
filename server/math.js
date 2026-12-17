const { z } = require('zod');

const topic = z.enum(['limits', 'derivatives', 'integrals', 'derivations']);
const expression = z.string().trim().min(1).max(240);
const problem = z
  .object({
    topic,
    expression,
    point: expression.optional(),
    direction: z.enum(['both', 'left', 'right']).optional(),
    order: z.number().int().min(1).max(5).optional(),
    implicit: z.boolean().optional(),
    lower: expression.optional(),
    upper: expression.optional(),
  })
  .strict()
  .refine(({ lower, upper }) => Boolean(lower) === Boolean(upper), {
    message: 'Enter both bounds for a definite integral.',
  });

function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

function mathClient(url, { timeoutMs = process.env.VERCEL ? 25000 : 8500 } = {}) {
  const base = url.endsWith('/') ? url : `${url}/`;
  return async (path, body) => {
    let response;
    try {
      response = await fetch(new URL(path.replace(/^\/+/, ''), base), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw error.name === 'TimeoutError'
        ? failure(504, 'The computation timed out. Try a simpler expression.')
        : failure(503, 'The math service is unavailable. Please retry shortly.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      throw failure(
        [422, 503, 504].includes(response.status) ? response.status : 502,
        typeof data?.detail === 'string' && response.status < 500
          ? data.detail
          : response.status === 504
            ? 'The computation took too long. Try a simpler expression.'
            : 'The solver could not complete this request. Please retry shortly.',
      );
    }
    return data;
  };
}

module.exports = { topic, expression, problem, failure, mathClient };
