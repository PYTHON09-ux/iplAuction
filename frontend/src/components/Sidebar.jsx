import { useApp } from '../context/AppContext';
import Icon from './Icon';

const ITEMS = [
  { section: 'Main' },
  { id: 'dashboard', icon: 'dashboard', label: 'Dashboard' },
  { id: 'events', icon: 'trophy', label: 'Auctions' },
  { section: 'Broadcast' },
  { id: 'broadcast', icon: 'live', label: 'Live Screen' },
  { id: 'auction', icon: 'live', label: 'Live Auction' },
  { section: 'Manage' },
  { id: 'players', icon: 'user', label: 'Players' },
  { id: 'teams', icon: 'shield', label: 'Teams' },
  { id: 'history', icon: 'history', label: 'History' },
  { section: 'System' },
  { id: 'settings', icon: 'settings', label: 'Settings' },
];

export default function Sidebar({ page, setPage }) {
  const { admin, logout, activeEvent } = useApp();

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="brand-mark"><Icon name="ball" size={22} stroke={2.1} /></div>
        <div className="brand-text">
          <h1>CricAuction</h1>
          <span>Admin Dashboard</span>
        </div>
      </div>

      {activeEvent && (
        <div className="sidebar-event">
          <div className="ev-label">Active auction</div>
          <div className="ev-name">{activeEvent.name}</div>
        </div>
      )}

      <nav className="sidebar-nav" aria-label="Main navigation">
        {ITEMS.map((item, i) =>
          item.section ? (
            <div key={i} className="nav-section">{item.section}</div>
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