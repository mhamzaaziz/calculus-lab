import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SurfaceArt from './SurfaceArt';
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  CircleHelp,
  Download,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { api } from './api';
import { Graph } from './Graph';
import { MathEntry, MathText } from './MathEntry';
import { normalize, previewTex } from './math';
import { topics } from './topics';

export function Solution({ result, expression, actions }) {
  if (!result) return null;
  return (
    <section className="card solution" aria-label="Worked solution">
      <div className="card-heading">
        <div className="section-icon">
          <ListOrdered size={18} />
        </div>
        <div>
          <h2>Worked solution</h2>
        </div>
        <div className="solution-actions">
          {actions}
          <button
            className="icon-button"
            type="button"
            title="Print or save as PDF"
            aria-label="Export solution as PDF"
            onClick={() => window.print()}
          >
            <Download size={18} />
          </button>
        </div>
      </div>
      {expression && (
        <div className="print-only">
          Calculus Lab · <MathText latex={previewTex(expression)} />
        </div>
      )}
      <div className="answer">
        <span>FINAL ANSWER</span>
        <MathText latex={result.latex} block />
      </div>
      <ol className="steps">
        {result.steps.map(({ rule, latex }, i) => (
          <li key={i}>
            <span className="step-number" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3>{rule}</h3>
              <MathText latex={latex} block />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Solver({ topic, solutionActions }) {
  const info = topics[topic];
  const [params] = useSearchParams();
  const read = (name, fallback) => params.get(name)?.slice(0, 240) || fallback;
  const requestedDirection = read('direction', 'both');
  const [shareStatus, setShareStatus] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [expression, setExpression] = useState(read('expression', info.initial));
  const [point, setPoint] = useState(read('point', '0'));
  const [direction, setDirection] = useState(
    ['left', 'right'].includes(requestedDirection) ? requestedDirection : 'both',
  );
  const [order, setOrder] = useState(
    /^[1-5]$/.test(params.get('order')) ? Number(params.get('order')) : 1,
  );
  const [integralType, setIntegralType] = useState(
    params.has('lower') && params.has('upper') ? 'definite' : 'indefinite',
  );
  const [lower, setLower] = useState(read('lower', '0'));
  const [upper, setUpper] = useState(read('upper', '2'));
  const [solved, setSolved] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const InfoIcon = info.icon;
  const implicit = topic === 'derivatives' && expression.includes('=');
  const next = {
    topic,
    expression,
    ...(topic === 'limits' && { point, direction }),
    ...(topic === 'derivatives' && { order: implicit ? 1 : order, implicit }),
    ...(topic === 'integrals' && integralType === 'definite' && { lower, upper }),
  };
  const current = JSON.stringify(next) === JSON.stringify(solved?.problem);
  const { result, problem } = current ? solved : {};
  const [preview, setPreview] = useState(expression);
  useEffect(() => {
    const timer = setTimeout(() => setPreview(expression), 180);
    return () => clearTimeout(timer);
  }, [expression]);
  const graph = result ? result.graph : { primary: implicit ? '' : normalize(preview) };

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setShareStatus('');
    setShareUrl('');
    setError('');
    try {
      const response = await api('/solve', { body: next });
      setSolved({ result: response, problem: next });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyProblem() {
    const url = new URL(window.location.pathname, window.location.origin);
    for (const [name, value] of Object.entries(problem)) {
      if (name !== 'topic' && name !== 'implicit') url.searchParams.set(name, value);
    }
    try {
      await navigator.clipboard.writeText(url.href);
      setShareStatus('Problem link copied.');
    } catch {
      setShareUrl(url.href);
      setShareStatus('Copy the problem link from the field below.');
    }
  }

  function loadExample(example) {
    setExpression(example);
    if (topic === 'limits') setPoint(example.includes('x-2') ? '2' : '0');
  }

  return (
    <>
      <div className="page-intro solver-hero">
        <SurfaceArt />
        <span className="intro-icon">
          <InfoIcon size={21} />
        </span>
        <div>
          <h1>{info.title}</h1>
          <p>{info.description}</p>
        </div>
      </div>
      {result && (
        <div className="problem-share">
          <button className="text-button" type="button" onClick={copyProblem}>
            Copy problem link
          </button>
          <span role="status">{shareStatus}</span>
          {shareUrl && (
            <input
              aria-label="Problem link"
              readOnly
              value={shareUrl}
              onFocus={(event) => event.target.select()}
            />
          )}
        </div>
      )}
      <div className="solver-grid">
        <div className="solver-column">
          <section className="card">
            <div className="card-heading">
              <div className="section-icon">
                <Sparkles size={18} />
              </div>
              <div>
                <h2>Problem setup</h2>
              </div>
            </div>
            <form
              className="solver-form"
              onChange={() => setError('')}
              onSubmit={submit}
              aria-busy={busy}
            >
              <MathEntry key={topic} value={expression} onChange={setExpression} />
              {topic === 'derivatives' && (
                <div className="field">
                  <label htmlFor="order">Derivative order</label>
                  <select
                    id="order"
                    value={implicit ? 1 : order}
                    disabled={implicit}
                    onChange={(event) => setOrder(Number(event.target.value))}
                  >
                    {[
                      'First derivative',
                      'Second derivative',
                      'Third derivative',
                      'Fourth derivative',
                      'Fifth derivative',
                    ].map((text, index) => (
                      <option key={text} value={index + 1}>
                        {text}
                      </option>
                    ))}
                  </select>
                  {implicit && <small>Implicit equations support the first derivative.</small>}
                </div>
              )}
              {topic === 'limits' && (
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="point">Approach point</label>
                    <input
                      id="point"
                      value={point}
                      onChange={(event) => setPoint(event.target.value)}
                      required
                      maxLength={240}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="direction">Direction</label>
                    <select
                      id="direction"
                      value={direction}
                      onChange={(event) => setDirection(event.target.value)}
                    >
                      <option value="both">Two-sided</option>
                      <option value="left">From the left</option>
                      <option value="right">From the right</option>
                    </select>
                  </div>
                </div>
              )}
              {topic === 'integrals' && (
                <>
                  <div className="field">
                    <label htmlFor="kind">Integral type</label>
                    <select
                      id="kind"
                      value={integralType}
                      onChange={(event) => setIntegralType(event.target.value)}
                    >
                      <option value="indefinite">Indefinite</option>
                      <option value="definite">Definite</option>
                    </select>
                  </div>
                  {integralType === 'definite' && (
                    <div className="field-row">
                      <div className="field">
                        <label htmlFor="lower">Lower bound</label>
                        <input
                          id="lower"
                          value={lower}
                          onChange={(event) => setLower(event.target.value)}
                          required
                          maxLength={240}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="upper">Upper bound</label>
                        <input
                          id="upper"
                          value={upper}
                          onChange={(event) => setUpper(event.target.value)}
                          required
                          maxLength={240}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="primary-button" disabled={busy || !expression.trim()} type="submit">
                {busy ? 'Solving…' : 'Solve problem'}
                <ArrowRight size={17} />
              </button>
            </form>
            <div className="examples">
              <p>Try an example</p>
              <div>
                {info.examples.map((example) => (
                  <button
                    className="example"
                    type="button"
                    key={example}
                    onClick={() => loadExample(example)}
                  >
                    <MathText latex={previewTex(example)} />
                    <ArrowUpRight size={13} />
                  </button>
                ))}
              </div>
            </div>
          </section>
          <div aria-live="polite">
            <Solution
              result={result}
              expression={problem?.expression}
              actions={result && solutionActions?.(problem, result)}
            />
          </div>
        </div>
        <aside className="solver-column">
          <section className="card graph-card">
            <div className="card-heading">
              <div className="section-icon mint">
                <ChartNoAxesCombined size={19} />
              </div>
              <div>
                <h2>Function graph</h2>
                <p>{result ? 'Explore the solved expression.' : 'Updates as you type.'}</p>
              </div>
            </div>
            {graph?.primary ? (
              <>
                <Graph trace {...graph} label={`Graph of ${graph.primary}`} />
                <div className="legend">
                  <span>
                    <i />
                    Function <MathText latex="f(x)" />
                  </span>
                  {graph.secondary && (
                    <span>
                      <i className="green" />
                      {topic === 'integrals' ? 'Antiderivative' : 'Derivative'}
                    </span>
                  )}
                  {graph.bounds && (
                    <span>
                      <i className="fill" />
                      Integral region
                    </span>
                  )}
                </div>
              </>
            ) : (
              <p className="graph-note muted">
                {implicit
                  ? 'Implicit equations give a slope in x and y.'
                  : 'Enter a function of x to see its graph.'}
              </p>
            )}
          </section>
          <div className="tip">
            <CircleHelp size={18} />
            <div>
              <h3>Expression tips</h3>
              <p>
                Use <code>^</code> for powers, <code>*</code> for multiplication, and parentheses around
                function arguments. Try <code>sqrt(x)</code> or <code>sin(x)</code>.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
