import { ArrowRightToLine, FunctionSquare, Sigma, FlaskConical } from 'lucide-react';

export const topics = {
  limits: {
    label: 'Limits',
    title: 'Limit Solver',
    icon: ArrowRightToLine,
    initial: 'sin(x)/x',
    description: 'Find what a function approaches at a point or at infinity.',
    examples: ['sin(x)/x', '(x^2-4)/(x-2)', '1/x'],
  },
  derivatives: {
    label: 'Derivatives',
    title: 'Derivative Solver',
    icon: FunctionSquare,
    initial: 'x^3 - 3x',
    description: 'Differentiate a function and follow the rule used at every step.',
    examples: ['sin(x^2)', 'x^2*exp(x)', '(x+1)/(x-1)', 'x^2+y^2=25'],
  },
  integrals: {
    label: 'Integrals',
    title: 'Integral Solver',
    icon: Sigma,
    initial: '2x*cos(x^2)',
    description: 'Find an antiderivative or evaluate an integral over an interval.',
    examples: ['2x*cos(x^2)', 'x*exp(x)', '1/(x*(x+1))'],
  },
  derivations: {
    label: 'First Principles',
    title: 'First-Principles Derivations',
    icon: FlaskConical,
    initial: 'sin(x)',
    description: 'Derive familiar differentiation formulas from the limit definition.',
    examples: ['sin(x)', 'exp(x)', 'x^n', 'x^4'],
  },
};
