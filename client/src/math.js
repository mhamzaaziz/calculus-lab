const functions = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  log: Math.log,
  exp: Math.exp,
  sqrt: Math.sqrt,
  Abs: Math.abs,
  sinh: Math.sinh,
  cosh: Math.cosh,
};
const operators = {
  '+': [1, (a, b) => a + b],
  '-': [1, (a, b) => a - b],
  '*': [2, (a, b) => a * b],
  '/': [2, (a, b) => a / b],
  '^': [4, (a, b) => a ** b],
};

export function normalize(value) {
  return value
    .trim()
    .replaceAll('−', '-')
    .replaceAll('**', '^')
    .replace(/(?<=[0-9)])\s*(?=[a-zA-Z(])/g, '*')
    .replace(/(?<=[xy])\s*(?=[xy(])/g, '*');
}

export function compile(value) {
  const input = normalize(value).replace(/\s/g, '');
  if (!input || input.length > 2000) throw new Error('Invalid expression');
  const tokens = input.match(/(?:\d+(?:\.\d*)?|\.\d+)|[A-Za-z]+|[()+*/^-]/g) || [];
  if (tokens.join('') !== input) throw new Error('Invalid expression');
  let index = 0;
  function read(min = 1) {
    const token = tokens[index++];
    let left;
    if (token === '+' || token === '-') {
      const child = read(3);
      left = (x) => (token === '+' ? child(x) : -child(x));
    } else if (token === '(') {
      left = read();
      if (tokens[index++] !== ')') throw new Error('Missing closing parenthesis');
    } else if (Object.hasOwn(functions, token)) {
      if (tokens[index++] !== '(') throw new Error('Missing opening parenthesis');
      const child = read();
      if (tokens[index++] !== ')') throw new Error('Missing closing parenthesis');
      left = (x) => functions[token](child(x));
    } else if (token === 'x') left = (x) => x;
    else if (token === 'pi') left = () => Math.PI;
    else if (token === 'e' || token === 'E') left = () => Math.E;
    else if (/^(?:\d|\.\d)/.test(token || '')) left = () => Number(token);
    else throw new Error('Unsupported plot expression');
    while (operators[tokens[index]]?.[0] >= min) {
      const operator = tokens[index++];
      const [precedence, operation] = operators[operator];
      const right = read(precedence + (operator === '^' ? 0 : 1));
      const previous = left;
      left = (x) => operation(previous(x), right(x));
    }
    return left;
  }
  const evaluator = read();
  if (index !== tokens.length) throw new Error('Invalid expression');
  return evaluator;
}

export function previewTex(raw) {
  return raw
    .replaceAll('**', '^')
    .replace(/[^a-zA-Z0-9()=.^/*+\- \u2212\u221e]/g, '')
    .replace(/\b(sin|cos|tan|log|exp)\b/g, '\\$1')
    .replace(/\bpi\b/g, '\\pi')
    .replace(/\b(inf|oo)\b|∞/g, '\\infty')
    .replace(/\^(\d+|n)/g, '^{$1}')
    .replaceAll('*', '\\cdot ');
}
