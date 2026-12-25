import { useApp } from '../context/AppContext';
import Icon from './Icon';

/* needsEvent: the item is only shown after an auction has been selected,
   because the page behind it works on one auction */
const ITEMS = [
  { section: 'Main' },
  { id: 'dashboard', icon: 'dashboard', label: 'Dashboard', needsEvent: true },
  { id: 'events', icon: 'trophy', label: 'Auctions' },
  { section: 'Broadcast', needsEvent: true },
  { id: 'broadcast', icon: 'live', label: 'Live Screen', needsEvent: true },
  { id: 'auction', icon: 'live', label: 'Live Auction', needsEvent: true },
  { section: 'Manage', needsEvent: true },
  { id: 'players', icon: 'user', label: 'Players', needsEvent: true },
  { id: 'teams', icon: 'shield', label: 'Teams', needsEvent: true },
  { id: 'history', icon: 'history', label: 'History', needsEvent: true },
  { section: 'System' },
  { id: 'settings', icon: 'settings', label: 'Settings' },
];

export default function Sidebar({ page, setPage }) {
  const { admin, logout, activeEvent } = useApp();
  const items = ITEMS.filter(i => activeEvent || !i.needsEvent);

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="brand-mark"><Icon name="ball" size={22} stroke={2.1} /></div>
        <div className="brand-text">
          <h1>CricAuction</h1>
          <span>Admin Dashboard</span>
        </div>
      </div>

      {activeEvent ? (
        <div className="sidebar-event">
          <div className="ev-label">Active auction</div>
          <div className="ev-name">{activeEvent.name}</div>
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 6, width: '100%' }} onClick={() => setPage('events')}>Change auction</button>
        </div>
      ) : (
        <div className="sidebar-event">
          <div className="ev-label">No auction selected</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text3)', lineHeight: 1.45, marginTop: 2 }}>Choose an auction to open the rest of the menu.</div>
          <button className="btn btn-primary btn-sm" style={{ marginTop: 8, width: '100%' }} onClick={() => setPage('events')}>Choose auction</button>
        </div>
      )}

      <nav className="sidebar-nav" aria-label="Main navigation">
        {items.map((item, i) =>
          item.section ? (
            <div key={`s-${item.section}`} className="nav-section">{item.section}</div>
          ) : (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
              title={item.label}
            >
              <span className="nav-icon"><Icon name={item.icon} size={20} /></span>
              <span>{item.label}</span>
            </button>
          )
        )}
        {/* only visible in the phone bottom bar */}
        <button className="nav-item nav-logout-mobile" onClick={logout} title="Log out">
          <span className="nav-icon"><Icon name="logout" size={20} /></span>
          <span>Log out</span>
        </button>
      </nav>

      <div className="sidebar-user">
        <div className="user-row">
          <div className="user-avatar">{admin?.name?.[0]?.toUpperCase() || 'A'}</div>
          <div className="user-meta" style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{admin?.name || 'Admin'}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text3)' }}>{admin?.username}</div>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" style={{ width: '100%' }} onClick={logout} title="Log out">
          <Icon name="logout" size={16} /><span>Log out</span>
        </button>
      </div>
    </aside>
  );
}