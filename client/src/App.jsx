import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardCheck,
  History as HistoryIcon,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Menu,
  UserRound,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import Solver from './Solver';
import Playground from './Playground';
import Formulas from './Formulas';
import Practice from './Practice';
import { BookmarkButton, Dashboard, History, SignIn } from './Accounts';
import { api } from './api';
import { topics } from './topics';

const groups = [
  ['Solvers', Object.entries(topics).map(([id, { label, icon }]) => [id, label, icon])],
  [
    'Learning tools',
    [
      ['playground', 'Visual Playground', ChartNoAxesCombined],
      ['practice', 'Practice', ClipboardCheck],
      ['formulas', 'Formula Sheet', BookOpen],
    ],
  ],
  [
    'Your work',
    [
      ['progress', 'Progress', Activity],
      ['history', 'Solution History', HistoryIcon],
    ],
  ],
];

function Sidebar({ menu, close, collapsed, toggle }) {
  const closeButton = useRef(null);
  useEffect(() => {
    if (menu) closeButton.current?.focus();
  }, [menu]);
  const action = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return (
    <aside
      id="navigation"
      className={menu ? 'sidebar open' : 'sidebar'}
      aria-label="Navigation"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menu) close();
      }}
    >
      <div className="sidebar-head">
        <Link className="brand" to="/derivatives" aria-label="Calculus Lab" onClick={close}>
          <img src="/icon.svg" width="36" height="36" alt="" />
          <span>Calculus Lab</span>
        </Link>
        <button ref={closeButton} className="drawer-close" aria-label="Close navigation" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <nav id="sidebar-links" aria-label="Workspace">
        {groups.map(([group, links]) => (
          <div className="nav-group" key={group}>
            <p>{group}</p>
            {links.map(([id, label, Icon]) => (
              <NavLink key={id} to={'/' + id} aria-label={label} onClick={close}>
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-controls="sidebar-links"
          aria-label={action}
          title={action}
        >
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          <span>{action}</span>
        </button>
      </div>
    </aside>
  );
}

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('calculus-theme') === 'dark');
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('calculus-sidebar') === 'compact',
  );
  const menuButton = useRef(null);
  function closeMenu() {
    if (!menu) return;
    setMenu(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  }
  useEffect(() => {
    if (!menu) return;
    const desktop = window.matchMedia('(min-width: 651px)');
    const dismiss = () => setMenu(false);
    desktop.addEventListener('change', dismiss);
    return () => desktop.removeEventListener('change', dismiss);
  }, [menu]);
  const [user, setUser] = useState(undefined);
  const [sessionError, setSessionError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const { pathname, search } = useLocation();
  const reducedMotion = useReducedMotion();
  const active = topics[pathname.slice(1)];
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('calculus-theme', dark ? 'dark' : 'light');
  }, [dark]);
  useEffect(() => {
    const request = new AbortController();
    api('/auth/me', { signal: request.signal })
      .then(({ user }) => setUser(user))
      .catch((error) => {
        if (error.name !== 'AbortError') setUser(null);
      });
    return () => request.abort();
  }, []);
  async function signOut() {
    setSessionError('');
    setLoggingOut(true);
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
    } catch (error) {
      setSessionError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className={collapsed ? 'app-shell compact' : 'app-shell'}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      {menu && <div className="scrim" aria-hidden="true" onClick={closeMenu} />}
      <Sidebar
        menu={menu}
        close={closeMenu}
        collapsed={collapsed}
        toggle={() => {
          localStorage.setItem('calculus-sidebar', collapsed ? 'full' : 'compact');
          setCollapsed(!collapsed);
        }}
      />
      <div className="workspace" inert={menu}>
        <header className="topbar">
          <button
            ref={menuButton}
            aria-controls="navigation"
            className="icon-button mobile-menu"
            title="Toggle navigation"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X size={21} /> : <Menu size={21} />}
          </button>
          <div className="breadcrumb">
            <span>
              {active
                ? 'Solvers'
                : ['/progress', '/history', '/account'].includes(pathname)
                  ? 'Your work'
                  : 'Learning tools'}
            </span>
            <ChevronRight size={14} />
            <strong>
              {active?.label ||
                {
                  '/playground': 'Visual Playground',
                  '/formulas': 'Formula Sheet',
                  '/practice': 'Practice',
                  '/progress': 'Progress',
                  '/history': 'Solution History',
                  '/account': 'Account',
                }[pathname] ||
                'Calculus Lab'}
            </strong>
          </div>
          <button
            className="icon-button theme-button"
            title={dark ? 'Light mode' : 'Dark mode'}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          {user ? (
            <button type="button" className="account-link" disabled={loggingOut} onClick={signOut}>
              <LogOut size={16} />
              Sign out
            </button>
          ) : (
            <Link className="account-link" to="/account">
              <UserRound size={16} />
              Sign in
            </Link>
          )}
        </header>
        <main id="main-content" className="main-content">
          {sessionError && (
            <p className="error" role="alert">
              {sessionError}
            </p>
          )}
          <motion.div
            key={pathname}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.24 }}
          >
            <Routes>
              {Object.keys(topics).map((topic) => (
                <Route
                  key={topic}
                  path={'/' + topic}
                  element={
                    <Solver
                      key={topic + search + (user?.email || '')}
                      topic={topic}
                      solutionActions={(_problem, result) =>
                        user &&
                        result.historyId && (
                          <BookmarkButton key={result.historyId} historyId={result.historyId} />
                        )
                      }
                    />
                  }
                />
              ))}
              <Route path="/playground" element={<Playground />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/formulas" element={<Formulas />} />
              <Route path="/progress" element={<Dashboard key={user?.email || 'guest'} user={user} />} />
              <Route path="/history" element={<History key={user?.email || 'guest'} user={user} />} />
              <Route
                path="/account"
                element={user ? <Navigate to="/progress" replace /> : <SignIn onUser={setUser} />}
              />
              <Route path="*" element={<Navigate to="/derivatives" replace />} />
            </Routes>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
