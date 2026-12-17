import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

if (existsSync('.env')) loadEnvFile('.env');
const base = 'http://localhost:' + (process.env.CLIENT_PORT || '8080');

async function post(path, data) {
  const response = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: process.env.CLIENT_ORIGIN || base },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new Error(result?.error || path + ' returned HTTP ' + response.status + ' at ' + base);
  }
  return result;
}

const result = await post('solve', { topic: 'derivatives', expression: 'x^3 - 3x', order: 1 });
if (result.expression !== '3*x**2 - 3' || !result.steps?.length) {
  throw new Error('Calculus Lab failed the startup derivative check at ' + base);
}
console.log('Calculus Lab is ready at ' + base);

if (process.argv.includes('--practice')) {
  for (const topic of ['limits', 'derivatives', 'integrals', 'derivations']) {
    for (const difficulty of ['beginner', 'intermediate', 'advanced']) {
      const { problems } = await post('practice/generate', { topic, difficulty });
      const { problem, token } = problems[0];
      const { expression } = await post('solve', problem);
      const { correct } = await post('practice/check', { token, answer: expression });
      if (!correct) throw new Error('Rejected solution for ' + JSON.stringify(problem));
      console.log(topic, difficulty, 'passed');
    }
  }
}
