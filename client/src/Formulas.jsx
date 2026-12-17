import { BookOpen } from 'lucide-react';
import { MathText } from './MathEntry';

const groups = [
  [
    'Derivatives',
    [
      ['Power rule', '\\frac{d}{dx}x^n=nx^{n-1}'],
      ['Product rule', "(fg)'=f'g+fg'"],
      ['Quotient rule', "\\left(\\frac{f}{g}\\right)'=\\frac{f'g-fg'}{g^2}"],
      ['Chain rule', "(f\\circ g)'(x)=f'(g(x))g'(x)"],
      ['Sine and cosine', "(\\sin x)'=\\cos x,\\quad (\\cos x)'=-\\sin x"],
      ['Exponential and logarithm', "(e^x)'=e^x,\\quad (\\log x)'=1/x\\;(x>0)"],
    ],
  ],
  [
    'Integrals',
    [
      ['Power rule', '\\int x^n\\,dx=\\frac{x^{n+1}}{n+1}+C\\quad(n\\ne -1)'],
      ['Reciprocal', '\\int \\frac{1}{x}\\,dx=\\log |x|+C'],
      ['Exponential', '\\int e^x\\,dx=e^x+C'],
      ['Sine and cosine', '\\int \\sin x\\,dx=-\\cos x+C,\\quad \\int \\cos x\\,dx=\\sin x+C'],
      ['Integration by parts', '\\int u\\,dv=uv-\\int v\\,du'],
      ['Fundamental theorem', "\\int_a^b f(x)\\,dx=F(b)-F(a),\\quad F'=f"],
    ],
  ],
  [
    'Limits',
    [
      ['Sum law', '\\lim(f+g)=\\lim f+\\lim g'],
      ['Product law', '\\lim(fg)=(\\lim f)(\\lim g)'],
      ['Quotient law', '\\lim(f/g)=\\frac{\\lim f}{\\lim g}\\quad(\\lim g\\ne 0)'],
      ['Trigonometric limit', '\\lim_{x\\to0}\\frac{\\sin x}{x}=1'],
      ['Logarithm limit', '\\lim_{x\\to0}\\frac{\\log(1+x)}{x}=1'],
    ],
  ],
];

export default function Formulas() {
  return (
    <>
      <div className="page-intro">
        <span className="intro-icon">
          <BookOpen size={21} />
        </span>
        <div>
          <h1>Formula Sheet</h1>
          <p>Essential rules for limits, derivatives, and integrals.</p>
        </div>
      </div>
      <div className="formula-grid">
        {groups.map(([title, rows]) => (
          <section className="card" key={title}>
            <div className="card-heading">
              <h2>{title}</h2>
            </div>
            <dl>
              {rows.map(([name, tex]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    <MathText latex={tex} block />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}
