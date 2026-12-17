import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { compile } from './math';

export function sample(fn, domain, count, maxY) {
  const segments = [];
  let segment = [];
  for (let i = 0; i < count; i++) {
    const x = domain[0] + ((domain[1] - domain[0]) * i) / (count - 1);
    const y = fn(x);
    const visible = Number.isFinite(y) && Math.abs(y) <= maxY;
    if (!visible || (segment.length && Math.abs(y - segment.at(-1)[1]) > maxY)) {
      if (segment.length > 1) segments.push(segment);
      segment = [];
    }
    if (visible) segment.push([x, y]);
  }
  if (segment.length > 1) segments.push(segment);
  return segments;
}

export function Graph({
  primary,
  secondary,
  bounds,
  series,
  trace = false,
  center = 0,
  xRange = 4,
  yRange = 7,
  label = 'Function graph',
}) {
  const element = useRef(null);
  const [plotInfo, setPlotInfo] = useState(null);
  const [position, setPosition] = useState(0.625);
  const [scale, setScale] = useState(1);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    const target = element.current;
    let observer;
    let frame;
    let chart;
    function releaseChart() {
      if (chart) {
        chart.removeAllListeners();
        delete chart.constructor.cache[chart.id];
      }
      target.replaceChildren();
    }
    let active = true;
    setProblem('');
    setPlotInfo(null);
    import('function-plot')
      .then(({ default: plot }) => {
        if (!active) return;
        const extent = [
          Math.min(center - xRange * scale, ...(bounds || []).map((n) => n - 0.3)),
          Math.max(center + xRange * scale, ...(bounds || []).map((n) => n + 0.3)),
        ];
        const vertical = yRange * scale;
        const data = [];
        const polyline = (points, color, attr) => ({
          points,
          fnType: 'points',
          graphType: 'polyline',
          color,
          attr,
        });
        const add = (input, color) => {
          if (!input) return;
          const fn = compile(input);
          if (bounds && input === primary && bounds[0] !== bounds[1]) {
            for (const group of sample(
              fn,
              [...bounds].sort((a, b) => a - b),
              180,
              vertical * 5,
            )) {
              const start = [group[0][0], 0];
              data.push(
                polyline([start, ...group, [group.at(-1)[0], 0], start], '#714ffa', {
                  fill: '#714ffa',
                  'fill-opacity': 0.16,
                }),
              );
            }
          }
          for (const group of sample(fn, extent, 501, vertical * 5)) data.push(polyline(group, color));
        };
        add(primary, '#714ffa');
        if (secondary) {
          try {
            add(secondary, '#069c80');
          } catch {
            setProblem('The secondary curve is unavailable for this expression.');
          }
        }
        for (const line of series || [])
          data.push(polyline(line.points, line.color || '#069c80', line.attr));
        let previousWidth;
        let previousHeight;
        const draw = () => {
          const width = Math.max(180, target.clientWidth);
          const height = target.clientHeight || 320;
          if (!active || (width === previousWidth && height === previousHeight)) return;
          previousWidth = width;
          previousHeight = height;
          releaseChart();
          chart = plot({
            target,
            width,
            height,
            xAxis: { domain: extent, label: 'x' },
            yAxis: { domain: [-vertical, vertical], label: 'y' },
            grid: true,
            disableZoom: true,
            data,
          });
          if (trace) setPlotInfo({ meta: chart.meta, evaluate: compile(primary), extent });
        };
        observer = new ResizeObserver(() => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(draw);
        });
        observer.observe(target);
        draw();
      })
      .catch(() => {
        if (active) setProblem('A graph is unavailable for this expression.');
      });
    return () => {
      active = false;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      releaseChart();
    };
  }, [primary, secondary, bounds, center, xRange, yRange, series, scale, trace]);
  const x = plotInfo && plotInfo.extent[0] + position * (plotInfo.extent[1] - plotInfo.extent[0]);
  const y = plotInfo?.evaluate(x);
  const meta = plotInfo?.meta;
  const visible = Number.isFinite(y) && meta.yScale(y) >= 0 && meta.yScale(y) <= meta.height;
  return (
    <>
      <div className="plot-frame">
        <div className="plot" ref={element} role="img" aria-label={label} />
        {visible && (
          <span
            className="trace-point"
            aria-hidden="true"
            style={{
              left: meta.margin.left + meta.xScale(x),
              top: meta.margin.top + meta.yScale(y),
            }}
          />
        )}
      </div>
      {problem && (
        <p className="muted graph-note" role="status">
          {problem}
        </p>
      )}
      <div className="graph-toolbar">
        {trace && plotInfo && (
          <label className="trace-control">
            <span>
              Trace x = {Number(x.toFixed(3))} · f(x) ={' '}
              {Number.isFinite(y) ? Number(y.toPrecision(5)) : 'undefined'}
            </span>
            <input
              aria-label="Trace function"
              type="range"
              min="0"
              max="1"
              step="0.001"
              value={position}
              onChange={(event) => setPosition(Number(event.target.value))}
            />
          </label>
        )}
        <button
          type="button"
          className="icon-button"
          aria-label="Zoom in"
          onClick={() => setScale((old) => Math.max(0.17, old / 1.3))}
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Zoom out"
          onClick={() => setScale((old) => Math.min(50, old * 1.3))}
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Reset zoom"
          onClick={() => setScale(1)}
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </>
  );
}
