import { useState, useEffect } from 'react';
import './index.css';
import './styles/theme.css';

import { AppProvider, useApp } from './context/AppContext';
import { api } from './utils/api';

import Sidebar from './components/Sidebar';
import Toast from './components/Toast';
import NotFound from './components/NotFound';

import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import Players from './pages/Players';
import Teams from './pages/Teams';
import Auction from './pages/Auction';
import History from './pages/History';
import Settings from './pages/Settings';
import ViewerPage from './pages/ViewerPage';
import RegisterPage from './pages/RegisterPage';
import BroadcastController from './pages/BroadcastController';

import { resolveRoute, LAST_PUBLIC } from './utils/routing';

const safeGet = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

const isStandalone = () => {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
};

// Resolves the screen for the current address.
// Unknown addresses display a 404 page instead of the admin login.
function currentRoute() {
  const input = (pathname) => ({
    pathname,
    standalone: isStandalone(),
    lastPublicPath: safeGet(LAST_PUBLIC),
    hasAdminToken: !!safeGet('ca_token'),
  });

  let r = resolveRoute(input(window.location.pathname));

  if (r.type === 'redirect') {
    window.history.replaceState(
      null,
      '',
      r.to + window.location.search
    );

    r = resolveRoute(input(r.to));
  }

  if (r.type === 'viewer') {
    try {
      localStorage.setItem(LAST_PUBLIC, r.path);
    } catch {
      // Private browsing mode
    }
  }

  return r;
}

// Pages that require an active auction.
const NEEDS_EVENT = [
  'dashboard',
  'auction',
  'players',
  'teams',
  'history',
  'broadcast',
];

function AdminApp() {
  const {
    admin,
    authLoading,
    activeEvent,
    eventRestoring,
  } = useApp();

  const [page, setPage] = useState('dashboard');

  // Wait for authentication and previously selected auction restoration.
  if (authLoading || (admin && eventRestoring)) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg)',
        }}
      >
        <div style={{ textAlign: 'center', color: 'var(--text3)' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>
            🏏
          </div>
          <div>Loading...</div>
        </div>
      </div>
    );
  }

  if (!admin) return <AuthPage />;

  // Without an active auction, show the Events page.
  // The requested page remains stored and opens once an auction is selected.
  const current =
    !activeEvent && NEEDS_EVENT.includes(page)
      ? 'events'
      : page;

  const pages = {
    dashboard: <Dashboard setPage={setPage} />,
    events: <Events setPage={setPage} />,
    auction: <Auction />,
    players: <Players />,
    teams: <Teams />,
    history: <History />,
    settings: <Settings />,
    broadcast: <BroadcastController />,
  };

  return (
    <div className="app-layout">
      <Sidebar page={current} setPage={setPage} />

      <main className="main-content">
        {pages[current] || pages.events}
      </main>

      <Toast />
    </div>
  );
}

// /viewer/TOKEN can be a live auction viewer or a player registration link.
// Check the registration endpoint first.
// A 404 means the token belongs to the auction viewer.
function ViewerOrRegister({ token }) {
  const [kind, setKind] = useState(null);

  useEffect(() => {
    let off = false;

    api.getRegisterInfo(token)
      .then(() => {
        if (!off) setKind('register');
      })
      .catch((e) => {
        if (!off) {
          setKind(e.status === 404 ? 'viewer' : 'register');
        }
      });

    return () => {
      off = true;
    };
  }, [token]);

  if (!kind) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        Loading…
      </div>
    );
  }

  // Public player registration: no authentication or sidebar.
  if (kind === 'register') {
    return <RegisterPage token={token} />;
  }

  // Public auction viewer: no admin authentication or sidebar.
  return (
    <AppProvider>
      <ViewerPage token={token} />
      <Toast />
    </AppProvider>
  );
}

export default function App() {
  const [route] = useState(currentRoute);

  if (route.type === 'viewer') {
    return <ViewerOrRegister token={route.token} />;
  }

  if (route.type === 'notfound') {
    return <NotFound />;
  }

  return (
    <AppProvider>
      <AdminApp />
    </AppProvider>
  );
}