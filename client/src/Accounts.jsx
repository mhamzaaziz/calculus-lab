import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Bookmark, BookOpen, LogIn } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from './api';
import { MathText } from './MathEntry';
import { previewTex } from './math';
import { Solution } from './Solver';
import { topics } from './topics';

export function SignIn({ onUser }) {
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await api('/auth/' + (register ? 'register' : 'login'), {
        body: { email, password },
      });
      onUser(response.user);
      navigate('/progress', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Intro
        icon={LogIn}
        title={register ? 'Create an account' : 'Sign in'}
        description="Keep your solution history and practice progress across devices."
      />
      <section className="card controls account-form">
        <form className="stack" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              autoComplete="email"
              required
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={register ? 12 : 1}
              maxLength={72}
              onChange={(event) => setPassword(event.target.value)}
            />
            {register && <small>Use at least 12 characters.</small>}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            <ArrowRight size={17} />
          </button>
        </form>
        <button
          className="text-button"
          type="button"
          disabled={busy}
          onClick={() => {
            setRegister(!register);
            setError('');
          }}
        >
          {register ? 'Already have an account? Sign in' : 'New to Calculus Lab? Create an account'}
        </button>
      </section>
    </>
  );
}

function Intro({ icon: Icon, title, description }) {
  return (
    <div className="page-intro">
      <span className="intro-icon">
        <Icon size={21} />
      </span>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}

function Access({ user }) {
  return (
    <section className="card controls">
      <p>{user === undefined ? 'Checking your session…' : 'Sign in to see your saved activity.'}</p>
      {user === null && (
        <Link className="primary-button" to="/account">
          Sign in
          <ArrowRight size={16} />
        </Link>
      )}
    </section>
  );
}

export function BookmarkButton({ historyId, initial = false, onChanged }) {
  const [favorite, setFavorite] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function change() {
    setBusy(true);
    setError('');
    try {
      const response = await api('/history/' + historyId + '/favorite', {
        method: 'PATCH',
        body: { favorite: !favorite },
      });
      setFavorite(response.favorite);
      onChanged?.(response.favorite);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={favorite ? 'Remove bookmark' : 'Bookmark solution'}
        aria-pressed={favorite}
        title={favorite ? 'Remove bookmark' : 'Bookmark solution'}
        disabled={busy}
        onClick={change}
      >
        <Bookmark size={17} fill={favorite ? 'currentColor' : 'none'} />
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

export function History({ user }) {
  const [filter, setFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    api(`/history?page=${page}&favorites=${filter}`, { signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, [user, filter, page]);

  function navigate(nextFilter, nextPage) {
    if (nextFilter === filter && nextPage === page) return;
    setSelected(null);
    setData(null);
    setError('');
    setFilter(nextFilter);
    setPage(nextPage);
  }

  function changed(id, favorite) {
    setData((old) => ({
      ...old,
      items:
        filter && !favorite
          ? old.items.filter((item) => item._id !== id)
          : old.items.map((item) => (item._id === id ? { ...item, favorite } : item)),
    }));
    if (filter && !favorite && selected === id) setSelected(null);
  }

  const item = data?.items.find((row) => row._id === selected);
  return (
    <>
      <Intro
        icon={BookOpen}
        title="Solution History"
        description="Revisit solved problems and bookmark the ones you want to keep handy."
      />
      {!user ? (
        <Access user={user} />
      ) : (
        <div className="stack">
          <section className="card controls no-print">
            <div className="segmented" role="group" aria-label="History filter">
              <button type="button" aria-pressed={!filter} onClick={() => navigate(false, 1)}>
                All solutions
              </button>
              <button type="button" aria-pressed={filter} onClick={() => navigate(true, 1)}>
                Bookmarks
              </button>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {!data && !error && (
              <p className="muted" role="status">
                Loading solutions…
              </p>
            )}
            {data?.items.length === 0 && (
              <p className="muted">
                {filter ? 'No bookmarks on this page.' : 'No saved solutions on this page.'}
              </p>
            )}
            {data?.items.map((row) => (
              <div className="history-row" key={row._id}>
                <button
                  type="button"
                  className="history-item"
                  aria-expanded={selected === row._id}
                  onClick={() => setSelected(selected === row._id ? null : row._id)}
                >
                  <span className="muted">
                    {topics[row.topic]?.label} · {new Date(row.createdAt).toLocaleDateString()}
                  </span>
                  <MathText latex={previewTex(row.problem.expression)} />
                </button>
                <BookmarkButton
                  historyId={row._id}
                  initial={row.favorite}
                  onChanged={(value) => changed(row._id, value)}
                />
              </div>
            ))}
            {data && (page > 1 || data.hasMore) && (
              <div className="split">
                <button
                  type="button"
                  className="text-button"
                  disabled={page === 1}
                  onClick={() => navigate(filter, page - 1)}
                >
                  Previous
                </button>
                <span>Page {page}</span>
                <button
                  type="button"
                  className="text-button"
                  disabled={!data.hasMore || page === 1000}
                  onClick={() => navigate(filter, page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </section>
          {item && <Solution result={item.solution} expression={item.problem.expression} />}
        </div>
      )}
    </>
  );
}

const accuracy = ({ correct = 0, attempted = 0 }) =>
  attempted ? Math.round((correct * 100) / attempted) : null;

export function Dashboard({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    api('/progress', { signal: controller.signal })
      .then(setData)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, [user]);

  return (
    <>
      <Intro
        icon={Activity}
        title="Your Progress"
        description="Track solved problems and practice accuracy by topic."
      />
      {!user ? (
        <Access user={user} />
      ) : error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : !data ? (
        <p role="status">Loading progress…</p>
      ) : (
        <div className="stack">
          <section className="card controls">
            <h2>By topic</h2>
            <div className="topic-stats">
              {Object.entries(topics).map(([id, topic]) => {
                const stats = data.topics[id] || {};
                const rate = accuracy(stats);
                return (
                  <div key={id}>
                    <div className="split">
                      <h3>{topic.label}</h3>
                      <strong>{rate === null ? '—' : rate + '%'}</strong>
                    </div>
                    <progress
                      max="100"
                      value={rate ?? 0}
                      aria-label={topic.label + ' practice accuracy'}
                    />
                    <p className="muted">
                      {stats.solved || 0} solved · {stats.attempted || 0} attempted
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="card controls">
            <h2>Practice accuracy over time</h2>
            <p className="muted">Days with attempts in the last 30 days (UTC).</p>
            {data.daily.length ? (
              <div className="daily-chart" role="list" aria-label="Daily accuracy">
                {data.daily.map((day) => (
                  <div className="day" key={day.date} role="listitem">
                    <strong>{accuracy(day)}%</strong>
                    <div className="day-track">
                      <i style={{ height: accuracy(day) + '%' }} />
                    </div>
                    <span>{day.date.slice(5)}</span>
                    <small>
                      {day.correct}/{day.attempted}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Complete a practice question to see your first data point.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
