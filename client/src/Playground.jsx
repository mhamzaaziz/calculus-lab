import { useMemo, useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import { Graph } from './Graph';
import { MathText } from './MathEntry';

const modes = { tangent: 'Tangent line', riemann: 'Riemann sums', epsilon: 'Epsilon–delta' };
const line = (points, color, attr) => ({ points, color, attr });
const green = '#069c80';

export default function Playground() {
  const [mode, setMode] = useState('tangent');
  const [point, setPoint] = useState(1);
  const [count, setCount] = useState(8);
  const [method, setMethod] = useState('midpoint');
  const [epsilon, setEpsilon] = useState(1);
  const [delta, setDelta] = useState(0.2);
  const sum = useMemo(() => {
    const width = 2 / count;
    const offset = { left: 0, midpoint: 0.5, right: 1 }[method];
    const heights = Array.from({ length: count }, (_, i) => ((i + offset) * width) ** 2);
    const rectangles = heights.map((height, i) => {
      const a = i * width,
        b = (i + 1) * width;
      return line(
        [
          [a, 0],
          [a, height],
          [b, height],
          [b, 0],
          [a, 0],
        ],
        green,
        { fill: green, 'fill-opacity': 0.16 },
      );
    });
    return { rectangles, total: heights.reduce((total, height) => total + height * width, 0) };
  }, [count, method]);
  const markers = useMemo(() => {
    if (mode === 'tangent') {
      return [
        line(
          [
            [-5, -10 * point - point ** 2],
            [5, 10 * point - point ** 2],
          ],
          green,
        ),
        line(
          [
            [point - 0.03, point ** 2],
            [point + 0.03, point ** 2],
          ],
          green,
          { 'stroke-width': 7, 'stroke-linecap': 'round' },
        ),
      ];
    }
    if (mode === 'riemann') return sum.rectangles;
    return [
      ...[1 - delta, 1 + delta].map((x) =>
        line(
          [
            [x, -5],
            [x, 5],
          ],
          green,
          { 'stroke-dasharray': '4 4' },
        ),
      ),
      ...[1 - epsilon, 1 + epsilon].map((y) =>
        line(
          [
            [-2, y],
            [4, y],
          ],
          '#c57520',
          { 'stroke-dasharray': '4 4' },
        ),
      ),
    ];
  }, [mode, point, sum, delta, epsilon]);
  const valid = delta * (2 + delta) <= epsilon + 1e-10;
  return (
    <>
      <div className="page-intro">
        <span className="intro-icon">
          <ChartNoAxesCombined size={21} />
        </span>
        <div>
          <h1>Visual Playground</h1>
          <p>Move the sliders and see how the mathematics changes.</p>
        </div>
      </div>
      <div className="segmented" role="group" aria-label="Visualization">
        {Object.entries(modes).map(([id, title]) => (
          <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
            {title}
          </button>
        ))}
      </div>
      <div className="play-grid">
        <section className="card graph-card">
          <div className="card-heading">
            <div>
              <h2>{modes[mode]}</h2>
              <p>
                <MathText latex="f(x)=x^2" />
              </p>
            </div>
          </div>
          <Graph
            primary="x^2"
            series={markers}
            center={mode === 'tangent' ? 0 : 1}
            xRange={mode === 'tangent' ? 3 : 2}
            yRange={mode === 'tangent' ? 8 : 5}
          />
        </section>
        <section className="card controls">
          <h2>Controls</h2>
          {mode === 'tangent' && (
            <>
              <Slider
                id="point-slider"
                title="Point x"
                value={point}
                onChange={setPoint}
                min={-2}
                max={2}
                step={0.05}
              />
              <div className="answer">
                <span>SLOPE AT THE POINT</span>
                <MathText latex={`f'(${point})=${Number((2 * point).toFixed(2))}`} block />
              </div>
              <p className="muted">
                The tangent line passes through the point and has slope equal to the derivative there.
              </p>
            </>
          )}
          {mode === 'riemann' && (
            <>
              <Slider
                id="rectangles"
                title="Rectangles"
                value={count}
                onChange={setCount}
                min={1}
                max={80}
                step={1}
              />
              <div className="field">
                <label htmlFor="method">Sample point</label>
                <select id="method" value={method} onChange={(event) => setMethod(event.target.value)}>
                  <option value="left">Left endpoint</option>
                  <option value="right">Right endpoint</option>
                  <option value="midpoint">Midpoint</option>
                </select>
              </div>
              <div className="answer">
                <span>ESTIMATED AREA ON [0, 2]</span>
                <MathText latex={`${sum.total.toFixed(4)}\\quad (\\text{exact }\\frac{8}{3})`} block />
              </div>
            </>
          )}
          {mode === 'epsilon' && (
            <>
              <Slider
                id="epsilon"
                title="Vertical tolerance ε"
                value={epsilon}
                onChange={setEpsilon}
                min={0.05}
                max={2}
                step={0.05}
              />
              <Slider
                id="delta"
                title="Horizontal tolerance δ"
                value={delta}
                onChange={setDelta}
                min={0.01}
                max={1}
                step={0.01}
              />
              <div className={'answer ' + (valid ? '' : 'warning')} role="status">
                <span>{valid ? 'THE CONDITION HOLDS' : 'DECREASE δ'}</span>
                <MathText
                  latex={
                    valid
                      ? '0<|x-1|<\\delta\\implies|x^2-1|<\\varepsilon'
                      : '\\delta(2+\\delta)>\\varepsilon'
                  }
                  block
                />
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function Slider({ id, title, value, onChange, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {title} <output htmlFor={id}>{value}</output>
      </label>
      <input
        id={id}
        type="range"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        {...props}
      />
    </div>
  );
}
