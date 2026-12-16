import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency } from '../utils/api';
import SponsorManager from '../components/SponsorManager';
import TeamAccessManager from '../components/TeamAccessManager';
import RegistrationManager from '../components/RegistrationManager';
import Icon from '../components/Icon';
import '../styles/dashboard.css';

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

function Donut({ sold, unsold, available }) {
  const total = sold + unsold + available;
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  const parts = [
    { v: sold, c: 'var(--green)' },
    { v: unsold, c: 'var(--red)' },
    { v: available, c: 'var(--accent)' },
  ];
  const pct = total ? Math.round(((sold + unsold) / total) * 100) : 0;
  return (
    <div className="db-donut-c">
      <svg viewBox="0 0 150 150" aria-hidden="true">
        <circle className="bg" cx="75" cy="75" r={R} />
        {total > 0 && parts.map((p, i) => {
          const len = (C * p.v) / total;
          const el = p.v > 0
            ? <circle key={i} cx="75" cy="75" r={R} stroke={p.c} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />
            : null;
          offset += len;
          return el;
        })}
      </svg>
      <div className="db-donut-n"><b>{pct}%</b><span>auctioned</span></div>
    </div>
  );
}

export default function Dashboard({ setPage }) {
  const { stats, refreshStats, teams, refreshTeams, activeEvent, showToast } = useApp();
  const [resetting, setResetting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState([]);

  const latest = useRef({});
  latest.current = { refreshStats, refreshTeams, activeEvent };

  const params = () => (latest.current.activeEvent ? { auctionEvent: latest.current.activeEvent._id } : {});

  const loadHistory = async () => {
    try { const h = await api.getAuctionHistory(params()); setHistory(Array.isArray(h) ? h : []); } catch (e) { /* keep the last list */ }
  };

  const loadAll = async () => {
    const p = params();
    await Promise.all([latest.current.refreshStats(p), latest.current.refreshTeams(p), loadHistory()]);
  };

  useEffect(() => {
    loadAll();
    const id = setInterval(loadAll, 10000);   // keeps the numbers live while the auction runs
    return () => clearInterval(id);
  }, [activeEvent?._id]); // eslint-disable-line

  const total = stats?.totalPlayers ?? 0;
  const sold = stats?.soldPlayers ?? 0;
  const unsold = stats?.unsoldPlayers ?? 0;
  const available = stats?.availablePlayers ?? 0;
  const pct = total ? Math.round((sold / total) * 100) : 0;
  const hs = stats?.highestSale;

  const viewerUrl = activeEvent ? `${window.location.origin}/viewer/${activeEvent.viewerToken}` : '';

  const copyViewerLink = () => {
    if (!activeEvent) return showToast('Select an auction first', 'error');
    navigator.clipboard.writeText(viewerUrl)
      .then(() => { showToast('Viewer link copied'); setCopied(true); setTimeout(() => setCopied(false), 2000); })
      .catch(() => showToast(viewerUrl, 'info'));
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all auction data for this event?')) return;
    setResetting(true);
    try {
      await api.resetAuction(activeEvent._id);
      showToast('Auction reset');
      await loadAll();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setResetting(false); }
  };

  const kpis = [
    { label: 'Players', value: stats ? total : '-', sub: 'in this auction', c: 'var(--text)' },
    { label: 'Sold', value: stats ? sold : '-', sub: `${pct}% done`, c: 'var(--green)' },
    { label: 'Unsold', value: stats ? unsold : '-', sub: 'no bids', c: '#fb7185' },
    { label: 'Available', value: stats ? available : '-', sub: 'still to come', c: 'var(--accent)' },
    { label: 'Teams', value: stats?.teamCount ?? '-', sub: 'playing', c: 'var(--blue)' },
    { label: 'Spent', value: stats ? formatCurrency(stats.totalBudgetSpent) : '-', sub: 'across all teams', c: 'var(--gold)', sm: true },
  ];

  const actions = [
    { label: 'Live auction', icon: 'live', page: 'auction', primary: true },
    { label: 'Players', icon: 'user', page: 'players' },
    { label: 'Teams', icon: 'shield', page: 'teams' },
    { label: 'History', icon: 'history', page: 'history' },
    { label: 'Auctions', icon: 'trophy', page: 'events' },
    { label: 'Settings', icon: 'settings', page: 'settings' },
  ];

  const statusClass = activeEvent?.status === 'Active' ? 'live' : activeEvent?.status === 'Completed' ? 'done' : '';

  return (
    <div className="db">
      {/* ── Hero ── */}
      {activeEvent ? (
        <section className="db-hero">
          <div className="db-hero-in">
            <div className="db-banner">
              {activeEvent.logo ? <img src={activeEvent.logo} alt={activeEvent.name} /> : <div className="db-banner-fb"><Icon name="ball" size={40} /></div>}
            </div>
            <div className="db-hero-text">
              <div className="db-kicker">
                <span className={`db-chip ${statusClass}`}>{(activeEvent.status || 'Draft').toUpperCase()}</span>
                {activeEvent.season && <span>Season {activeEvent.season}</span>}
              </div>
              <h1 className="db-title">{activeEvent.name}</h1>
              {activeEvent.description && <div className="db-sub">{activeEvent.description}</div>}
            </div>
            <div className="db-hero-actions">
              <button className="db-btn primary" onClick={() => setPage('auction')}><Icon name="live" size={16} /> Go live</button>
              <a className="db-btn" href={viewerUrl} target="_blank" rel="noreferrer"><Icon name="link" size={16} /> Viewer</a>
              <button className="db-btn" onClick={handleReset} disabled={resetting}>
                <Icon name="sync" size={16} className={resetting ? 'a-spin' : ''} /> {resetting ? 'Resetting…' : 'Reset'}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="db-empty" onClick={() => setPage('events')}>
          <Icon name="trophy" size={30} />
          <div style={{ flex: 1 }}><b>No auction selected</b><span>Tap to pick an auction event</span></div>
          <Icon name="chevronDown" size={20} style={{ transform: 'rotate(-90deg)' }} />
        </div>
      )}

      {/* ── KPIs ── */}
      <section className="db-kpis">
        {kpis.map(k => (
          <div key={k.label} className="db-kpi" style={{ '--c': k.c }}>
            <div className="db-kpi-l">{k.label}</div>
            <div className={`db-kpi-v${k.sm ? ' sm' : ''}`}>{k.value}</div>
            <div className="db-kpi-s">{k.sub}</div>
          </div>
        ))}
      </section>

      {/* ── Progress, spotlight, recent ── */}
      <section className="db-grid">
        <div className="db-card">
          <div className="db-card-h"><h3>Auction progress</h3></div>
          <div className="db-donut">
            <Donut sold={sold} unsold={unsold} available={available} />
            <div className="db-legend">
              <div className="db-leg" style={{ '--c': 'var(--green)' }}><i />Sold<b>{sold}</b></div>
              <div className="db-leg" style={{ '--c': 'var(--red)' }}><i />Unsold<b>{unsold}</b></div>
              <div className="db-leg" style={{ '--c': 'var(--accent)' }}><i />Available<b>{available}</b></div>
            </div>
          </div>
        </div>

        <div className="db-card">
          <div className="db-card-h"><h3>Highest sale</h3></div>
          {hs ? (
            <div className="db-spot">
              <div className="db-spot-top">
                <div className="db-av">{hs.imageUrl ? <img src={hs.imageUrl} alt="" /> : initials(hs.name)}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="db-spot-name">{hs.name}</div>
                  <div className="db-spot-role">{hs.role}</div>
                </div>
              </div>
              <div className="db-spot-price">{formatCurrency(hs.soldPrice)}</div>
              {hs.team && (
                <div className="db-spot-team">
                  {hs.team.logo ? <img src={hs.team.logo} alt="" /> : <span className="db-dot" style={{ background: hs.team.color }} />}
                  <span>{hs.team.name}</span>
                </div>
              )}
            </div>
          ) : <div className="db-none">No sales yet</div>}
        </div>

        <div className="db-card">
          <div className="db-card-h"><h3>Recent results</h3><button className="db-link" onClick={() => setPage('history')}>All <Icon name="chevronDown" size={14} style={{ transform: 'rotate(-90deg)' }} /></button></div>
          {history.length === 0 ? <div className="db-none">Nothing sold yet</div> : (
            <div className="db-rows">
              {history.slice(0, 6).map(h => (
                <div key={h._id} className="db-row">
                  <div className="db-av">{h.player?.imageUrl ? <img src={h.player.imageUrl} alt="" /> : initials(h.player?.name)}</div>
                  <div className="db-row-main"><b>{h.player?.name}</b><span>{h.player?.role}</span></div>
                  {h.status === 'Sold'
                    ? <div className="db-row-end"><b>{formatCurrency(h.currentBid)}</b><span>{h.currentBidTeam?.name || h.currentBidTeam?.shortName}</span></div>
                    : <span className="db-pill">Unsold</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Teams ── */}
      <section className="db-card">
        <div className="db-card-h"><h3>Teams and purse</h3><button className="db-link" onClick={() => setPage('teams')}>Manage <Icon name="chevronDown" size={14} style={{ transform: 'rotate(-90deg)' }} /></button></div>
        {teams.length === 0 ? (
          <div className="db-none">{activeEvent ? 'No teams yet' : 'Select an auction'}</div>
        ) : (
          <div className="db-teams">
            {teams.map(t => {
              const spent = t.budget - t.remainingBudget;
              const p = t.budget ? Math.min(100, Math.round((spent / t.budget) * 100)) : 0;
              const low = t.remainingBudget < t.budget * 0.2;
              return (
                <div key={t._id} className="db-team" style={{ '--tc': t.color || 'var(--accent)' }}>
                  <div className="db-team-top">
                    <div className="db-tlogo">{t.logo ? <img src={t.logo} alt={t.name} /> : initials(t.shortName || t.name)}</div>
                    <div style={{ minWidth: 0 }}>
                      <div className="db-team-name">{t.name}</div>
                      <div className="db-team-meta">{t.players.length} of {t.maxPlayers} players</div>
                    </div>
                    <div className={`db-team-purse${low ? ' low' : ''}`}><b>{formatCurrency(t.remainingBudget)}</b><span>left</span></div>
                  </div>
                  <div className="db-bar"><i style={{ width: `${p}%` }} /></div>
                  <div className="db-team-foot"><span>Spent {formatCurrency(spent)}</span><span>{p}%</span></div>
                  {t.players.length > 0 && (
                    <div className="db-chips">
                      {t.players.slice(0, 4).map(pl => <span key={pl._id}>{pl.name}</span>)}
                      {t.players.length > 4 && <span>+{t.players.length - 4}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Quick actions ── */}
      <section className="db-actions">
        {actions.map(a => (
          <button key={a.page} className={`db-act${a.primary ? ' primary' : ''}`} onClick={() => setPage(a.page)}>
            <Icon name={a.icon} size={20} />{a.label}
          </button>
        ))}
      </section>

      {activeEvent && <SponsorManager />}
      {activeEvent && <TeamAccessManager />}
      {activeEvent && <RegistrationManager />}

      {/* ── Viewer link ── */}
      {activeEvent && (
        <section className="db-card">
          <div className="db-card-h"><h3>Public viewer link</h3></div>
          <div className="db-link-box">
            <span>{viewerUrl}</span>
            <button className={`db-copy${copied ? ' ok' : ''}`} onClick={copyViewerLink}>
              <Icon name={copied ? 'check' : 'copy'} size={15} /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div style={{ fontSize: '.72rem', color: 'var(--text3)', marginTop: 8 }}>Read-only, refreshes by itself, no login needed</div>
        </section>
      )}
    </div>
  );
}