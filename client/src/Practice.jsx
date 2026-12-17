import { useEffect, useState } from 'react';
import { ArrowRight, Check, CircleX, ClipboardCheck, Timer } from 'lucide-react';
import { api } from './api';
import { MathEntry, MathText } from './MathEntry';
import { previewTex } from './math';
import { Solution } from './Solver';
import { topics } from './topics';

export function problemTex(problem) {
  const { topic, expression, point, direction, order, lower, upper } = problem;
  const tex = previewTex(expression);
  if (topic === 'limits') {
    const side = { left: '^{-}', right: '^{+}' }[direction] || '';
    return `\\lim_{x\\to ${previewTex(point || '0')}${side}}\\left(${tex}\\right)`;
  }
  if (topic === 'integrals') {
    return `\\int${lower === undefined ? '' : `_{${previewTex(lower)}}^{${previewTex(upper)}}`} ${tex}\\,dx`;
  }
  const exponent = order > 1 ? `^{${order}}` : '';
  return `\\frac{d${exponent}}{dx${exponent}}\\left(${tex}\\right)`;
}

export default function Practice() {
  const [topic, setTopic] = useState('derivatives');
  const [difficulty, setDifficulty] = useState('beginner');
  const [mode, setMode] = useState('practice');
  const [session, setSession] = useState(null);
  const [position, setPosition] = useState(0);
  const [answer, setAnswer] = useState('');
  const [grades, setGrades] = useState([]);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = session?.problems[position];
  const grade = grades[position];
  const ended = session && (!current || (session.expiresAt && remaining === 0 && !busy));

  useEffect(() => {
    if (!session?.expiresAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000)));
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [session]);

  async function start(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const next = await api('/practice/generate', { body: { topic, difficulty, mode } });
      setRemaining(next.expiresAt ? Math.max(0, Math.ceil((next.expiresAt - Date.now()) / 1000)) : 0);
      setGrades([]);
      setPosition(0);
      setAnswer('');
      setSession(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function check(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api('/practice/check', { body: { token: current.token, answer } });
      setGrades((old) => [...old, result]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setError('');
    setPosition((old) => old + 1);
    setAnswer('');
  }

  return (
    <>
      <div className="page-intro">
        <span className="intro-icon">
          <ClipboardCheck size={21} />
        </span>
        <div>
          <h1>Practice</h1>
          <p>Work through randomized problems and check your answers.</p>
        </div>
      </div>
      <div className="play-grid">
        <section className="card controls no-print">
          <h2>Session settings</h2>
          <form className="stack" onSubmit={start}>
            <div className="field">
              <label htmlFor="practice-topic">Topic</label>
              <select
                id="practice-topic"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
              >
                {Object.entries(topics).map(([id, info]) => (
                  <option key={id} value={id}>
                    {info.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="difficulty">Difficulty</label>
              <select
                id="difficulty"
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="mode">Mode</label>
              <select id="mode" value={mode} onChange={(event) => setMode(event.target.value)}>
                <option value="practice">Single problem</option>
                <option value="quiz">Timed quiz · 5 questions / 3 minutes</option>
              </select>
            </div>
            <button className="primary-button" disabled={busy} type="submit">
              {session ? 'Start a new session' : 'Start session'}
              <ArrowRight size={16} />
            </button>
          </form>
        </section>
        <div className="stack">
          <section className="card controls no-print">
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {!session && (
              <>
                <h2>Ready to practice?</h2>
                <p className="muted">Choose a topic and difficulty to generate a question.</p>
              </>
            )}
            {ended && (
              <>
                <h2>{session.expiresAt ? 'Quiz summary' : 'Practice summary'}</h2>
                <p role="status">
                  <strong>
                    {grades.filter((item) => item.correct).length} / {session.problems.length}
                  </strong>{' '}
                  correct · {grades.length} answered
                </p>
              </>
            )}
            {current && !ended && (
              <>
                <div className="split">
                  <h2>
                    Question {position + 1} of {session.problems.length}
                  </h2>
                  {session.expiresAt && (
                    <span className="timer" role="timer">
                      <Timer size={17} />
                      {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <div className="answer">
                  <MathText latex={problemTex(current.problem)} block />
                </div>
                {!grade ? (
                  <form className="stack" onSubmit={check}>
                    <MathEntry
                      key={current.token}
                      id="practice-answer"
                      value={answer}
                      onChange={setAnswer}
                      label="Your answer"
                    />
                    <button type="submit" className="primary-button" disabled={busy || !answer.trim()}>
                      {busy ? 'Checking…' : 'Check answer'}
                    </button>
                  </form>
                ) : (
                  <>
                    <p className={grade.correct ? 'feedback correct' : 'feedback error'} role="status">
                      {grade.correct ? (
                        <>
                          <Check size={17} /> Correct
                        </>
                      ) : (
                        <>
                          <CircleX size={17} /> That answer is not equivalent.
                        </>
                      )}
                    </p>
                    <button className="primary-button" type="button" onClick={next}>
                      {position + 1 < session.problems.length ? 'Next question' : 'View score'}
                      <ArrowRight size={16} />
                    </button>
                  </>
                )}
              </>
            )}
          </section>
          {grade && <Solution result={grade.solution} expression={current.problem.expression} />}
          {ended && !grade && grades.length > 0 && (
            <Solution
              result={grades.at(-1).solution}
              expression={session.problems[grades.length - 1].problem.expression}
            />
          )}
        </div>
      </div>
    </>
  );
}
