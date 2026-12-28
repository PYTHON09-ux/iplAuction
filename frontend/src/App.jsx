import { useState, useEffect } from 'react';
import './index.css';
import './styles/theme.css'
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

const safeGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const isStandalone = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch { return false; }
};

// Works out the screen for the address. Unknown addresses are a 404 page, no longer the admin login.
function currentRoute() {
  const input = (pathname) => ({ pathname, standalone: isStandalone(), lastPublicPath: safeGet(LAST_PUBLIC), hasAdminToken: !!safeGet('ca_token') });
  let r = resolveRoute(input(window.location.pathname));
  if (r.type === 'redirect') {
    window.history.replaceState(null, '', r.to + window.location.search);
    r = resolveRoute(input(r.to));
  }
  if (r.type === 'viewer') { try { localStorage.setItem(LAST_PUBLIC, r.path); } catch { /* private mode */ } }
  return r;
}

// pages that work on one auction: they open only after an auction has been selected
const NEEDS_EVENT = ['dashboard', 'auction', 'players', 'teams', 'history', 'broadcast'];

function AdminApp() {
  const { admin, authLoading, activeEvent, eventRestoring } = useApp();
  const [page, setPage] = useState('dashboard');

  if (authLoading || (admin && eventRestoring)) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div style={{ textAlign: 'center', color: 'var(--text3)' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🏏</div>
          <div>Loading...</div>
        </div>
      </div>
    );
  }

  if (!admin) return <AuthPage />;

  // no auction selected: the Auctions page is where to start, and the page you asked for opens as soon as an auction is selected
  const current = !activeEvent && NEEDS_EVENT.includes(page) ? 'events' : page;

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

/* /viewer/TOKEN can be a live auction viewer or a player registration link.
   Pages that ViewerPage already knows (team portal, auctioneer desk, REGISTER-xxxx) need no check at all.
   For any other token the viewer's own address is asked first: a real viewer link answers 200, so the usual
   visitor never causes a "404 Not Found" in the browser console. Only when that says "no such auction" is the
   registration link checked. If the first check fails for another reason (network, server) the viewer page opens
   and shows its own message and keeps retrying. */
const KNOWN_PAGES = new Set(['TEAMPORT', 'TEAM', 'AUCTDESK']);

async function detectKind(token) {
  if (KNOWN_PAGES.has(token) || /^REGISTER-/.test(token)) return 'viewer';     // ViewerPage opens these itself
  try {
    await api.getEventLive(token);
    return 'viewer';
  } catch (e) {
    if (e.status !== 404) return 'viewer';
  }
  try {
    await api.getRegisterInfo(token);
    return 'register';
  } catch (e) {
    return e.status === 404 ? 'viewer' : 'register';     // 404 both times: unknown link, the viewer page says "Auction not found"
  }
}

function ViewerOrRegister({ token }) {
  const [kind, setKind] = useState(null);

  useEffect(() => {
    let off = false;
    detectKind(token).then(k => { if (!off) setKind(k); });
    return () => { off = true; };
  }, [token]);

  if (!kind) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Loading…
      </div>
    );
  }

  // Public player registration: no auth, no sidebar, no AppProvider needed
  if (kind === 'register') return <RegisterPage token={token} />;

  // Viewer mode: no auth, no sidebar
  return (
    <AppProvider>
      <ViewerPage token={token} />
      <Toast />
    </AppProvider>
  );
}

export default function App() {
  const [route] = useState(currentRoute);

  if (route.type === 'viewer') return <ViewerOrRegister token={route.token} />;
  if (route.type === 'notfound') return <NotFound />;

  return (
    <AppProvider>
      <AdminApp />
    </AppProvider>
  );
}