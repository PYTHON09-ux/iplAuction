import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency } from '../utils/api';
import SponsorManager from '../components/SponsorManager';
import TeamAccessManager from '../components/TeamAccessManager';
import RegistrationManager from '../components/RegistrationManager';
import RegistrationFormBuilder from './RegistrationFormBuilder';

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

const CSS = `
.db{--navy:#0b1b4d;--blue:#1e5bd8;--orange:#f58220;--gold:#ffb81c;display:flex;flex-direction:column;gap:16px}
.db *{box-sizing:border-box}
.db h1,.db h2,.db h3{margin:0}

/* hero */
.db-hero{position:relative;overflow:hidden;border-radius:18px;padding:22px 24px;color:#fff;background:linear-gradient(120deg,#07102f,#0f2c7a 60%,#1b3fa8);border:1px solid rgba(255,255,255,.08)}
.db-hero::before{content:"";position:absolute;inset:0 -60px;background:repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 3px,transparent 3px 36px);animation:dbHatch 2.6s linear infinite;pointer-events:none}
@keyframes dbHatch{to{transform:translateX(39.7px)}}
.db-hero-in{position:relative;z-index:1;display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.db-banner{flex:none;display:flex;align-items:center;justify-content:center;max-width:min(300px,100%)}
.db-banner img{display:block;max-width:100%;max-height:120px;object-fit:contain;filter:drop-shadow(0 10px 24px rgba(0,0,0,.4))}
.db-banner-fb{width:88px;height:88px;border-radius:20px;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;font-size:2.4rem}
.db-hero-text{flex:1;min-width:220px}
.db-kicker{display:flex;align-items:center;gap:10px;font-size:.78rem;font-weight:600;color:rgba(255,255,255,.75);margin-bottom:6px}
.db-chip{padding:3px 11px;border-radius:6px;font-size:.7rem;font-weight:800;letter-spacing:.04em;background:var(--gold);color:#1a1200}
.db-chip.live{background:#ef4444;color:#fff}
.db-chip.done{background:#34d399;color:#04241a}
.db-title{font-family:Rajdhani,sans-serif;font-style:italic;font-weight:700;line-height:1.2;font-size:clamp(1.7rem,4.6vw,3rem);padding-block:.04em;overflow-wrap:anywhere}
.db-sub{margin-top:6px;color:rgba(255,255,255,.75);font-size:.88rem;line-height:1.5}
.db-hero-actions{display:flex;gap:8px;flex-wrap:wrap}
.db-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.1);color:#fff;font-family:'Exo 2',sans-serif;font-size:.82rem;font-weight:700;cursor:pointer;text-decoration:none;transition:transform .12s,background .15s;min-height:42px;-webkit-tap-highlight-color:transparent}
.db-btn:hover{background:rgba(255,255,255,.18)}
.db-btn:active{transform:scale(.96)}
.db-btn.primary{background:linear-gradient(120deg,var(--orange),#ff9a3d);border-color:transparent;color:#fff;box-shadow:0 10px 24px rgba(245,130,32,.35)}
.db-btn:disabled{opacity:.55;cursor:not-allowed}

/* empty */
.db-empty{display:flex;align-items:center;gap:16px;padding:20px 22px;border-radius:16px;background:var(--card);border:1px dashed var(--border);cursor:pointer}
.db-empty b{display:block;color:var(--accent);font-size:1rem}
.db-empty span{color:var(--text3);font-size:.82rem}

/* kpis */
.db-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
.db-kpi{position:relative;overflow:hidden;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px 14px 12px 18px}
.db-kpi::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.db-kpi-l{font-size:.7rem;font-weight:700;color:var(--text3);letter-spacing:.05em;text-transform:uppercase}
.db-kpi-v{margin-top:6px;font-family:Rajdhani,sans-serif;font-weight:700;line-height:1.1;color:var(--c);font-size:clamp(1.5rem,2.6vw,2.1rem);font-variant-numeric:tabular-nums}
.db-kpi-v.sm{font-size:clamp(1.15rem,2vw,1.55rem)}
.db-kpi-s{margin-top:3px;font-size:.72rem;color:var(--text3)}

/* cards */
.db-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.2fr);gap:14px}
.db-card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px;min-width:0}
.db-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}
.db-card-h h3{font-family:Rajdhani,sans-serif;font-size:1.05rem;font-weight:700;letter-spacing:.02em}
.db-link{background:none;border:none;color:var(--accent);font-family:'Exo 2',sans-serif;font-size:.78rem;font-weight:700;cursor:pointer;padding:0}

/* progress */
.db-donut{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.db-donut-c{position:relative;width:150px;height:150px;flex:none}
.db-donut-c svg{width:150px;height:150px;transform:rotate(-90deg)}
.db-donut-c circle{fill:none;stroke-width:14}
.db-donut-c .bg{stroke:var(--border)}
.db-donut-n{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.db-donut-n b{font-family:Rajdhani,sans-serif;font-size:2.1rem;line-height:1}
.db-donut-n span{font-size:.7rem;color:var(--text3)}
.db-legend{display:flex;flex-direction:column;gap:10px;flex:1;min-width:120px}
.db-leg{display:flex;align-items:center;gap:9px;font-size:.83rem}
.db-leg i{width:10px;height:10px;border-radius:3px;background:var(--c)}
.db-leg b{margin-left:auto;font-family:Rajdhani,sans-serif;font-size:1.1rem}

/* spotlight */
.db-spot{display:flex;flex-direction:column;gap:12px;height:100%}
.db-spot-top{display:flex;align-items:center;gap:12px}
.db-av{width:60px;height:60px;border-radius:50%;background:var(--bg3);overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;font-weight:800;border:2px solid var(--gold)}
.db-av img{width:100%;height:100%;object-fit:cover}
.db-spot-name{font-family:Rajdhani,sans-serif;font-size:1.35rem;font-weight:700;line-height:1.3;padding-block:.05em;overflow-wrap:anywhere}
.db-spot-role{font-size:.78rem;color:var(--text2)}
.db-spot-price{font-family:Rajdhani,sans-serif;font-style:italic;font-weight:800;font-size:clamp(2.2rem,4vw,3rem);line-height:1.1;color:var(--gold)}
.db-spot-team{display:flex;align-items:center;gap:8px;font-size:.86rem;color:var(--text2)}
.db-spot-team img,.db-dot{width:22px;height:22px;border-radius:6px;object-fit:cover}
.db-dot{display:inline-block}
.db-none{display:flex;align-items:center;justify-content:center;color:var(--text3);font-size:.85rem;text-align:center;padding:24px 0}

/* recent */
.db-rows{display:flex;flex-direction:column}
.db-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border)}
.db-row:last-child{border-bottom:0}
.db-row .db-av{width:36px;height:36px;font-size:.7rem;border-width:0}
.db-row-main{flex:1;min-width:0}
.db-row-main b{display:block;font-size:.86rem;line-height:1.45;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.db-row-main span{font-size:.72rem;color:var(--text3)}
.db-row-end{text-align:right;flex:none}
.db-row-end b{display:block;font-family:Rajdhani,sans-serif;font-size:1rem;color:var(--green)}
.db-row-end span{font-size:.7rem;color:var(--text3)}
.db-pill{padding:3px 10px;border-radius:99px;font-size:.7rem;font-weight:700;background:rgba(240,74,74,.12);color:var(--red)}

/* teams */
.db-teams{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.db-team{position:relative;overflow:hidden;background:var(--bg2);border:1px solid var(--border);border-radius:14px;padding:14px 14px 12px 18px}
.db-team::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--tc,var(--accent))}
.db-team-top{display:flex;align-items:center;gap:10px}
.db-tlogo{width:38px;height:38px;border-radius:10px;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;font-family:Rajdhani,sans-serif;font-weight:700;color:#fff;background:var(--tc,var(--bg3))}
.db-tlogo img{width:100%;height:100%;object-fit:cover}
.db-team-name{font-weight:700;font-size:.92rem;line-height:1.45;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.db-team-meta{font-size:.72rem;color:var(--text3)}
.db-team-purse{margin-left:auto;text-align:right;flex:none}
.db-team-purse b{display:block;font-family:Rajdhani,sans-serif;font-size:1.3rem;line-height:1.1;color:var(--green)}
.db-team-purse.low b{color:var(--red)}
.db-team-purse span{font-size:.66rem;color:var(--text3)}
.db-bar{height:6px;border-radius:3px;background:var(--border);margin:11px 0 6px;overflow:hidden}
.db-bar i{display:block;height:100%;border-radius:3px;background:var(--tc,var(--accent));transition:width .6s ease}
.db-team-foot{display:flex;justify-content:space-between;font-size:.7rem;color:var(--text3)}
.db-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:9px}
.db-chips span{padding:2px 8px;border-radius:6px;background:var(--bg3);border:1px solid var(--border);font-size:.7rem;line-height:1.6}

/* actions + link */
.db-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.db-act{display:flex;align-items:center;gap:10px;padding:13px 14px;border-radius:12px;background:var(--card);border:1px solid var(--border);color:var(--text);font-family:'Exo 2',sans-serif;font-size:.86rem;font-weight:700;cursor:pointer;transition:transform .12s,border-color .15s;-webkit-tap-highlight-color:transparent}
.db-act:hover{border-color:var(--accent)}
.db-act:active{transform:scale(.97)}
.db-act em{font-style:normal;font-size:1.2rem}
.db-act.primary{background:var(--accent);border-color:var(--accent);color:#000}
.db-link-box{display:flex;align-items:center;gap:8px;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:8px 10px}
.db-link-box span{flex:1;min-width:0;font-family:monospace;font-size:.74rem;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.db-copy{background:var(--accent);border:none;color:#000;border-radius:8px;padding:7px 14px;font-family:'Exo 2',sans-serif;font-size:.78rem;font-weight:800;cursor:pointer;min-height:34px;flex:none}
.db-copy.ok{background:var(--green);color:#fff}

@media (max-width:1100px){
  .db-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
  .db-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .db-grid>.db-card:last-child{grid-column:1/-1}
}
@media (max-width:640px){
  .db-hero{padding:16px}
  .db-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .db-grid{grid-template-columns:1fr}
  .db-donut{justify-content:center}
  .db-hero-actions{width:100%}
  .db-hero-actions .db-btn{flex:1}
}
@media (prefers-reduced-motion:reduce){.db-hero::before{animation:none}}
`;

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
  const [view, setView] = useState('home');   // 'home' or 'form' (the registration form editor)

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
      .then(() => { showToast('Viewer link copied!'); setCopied(true); setTimeout(() => setCopied(false), 2000); })
      .catch(() => showToast(viewerUrl, 'info'));
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all auction data for this event?')) return;
    setResetting(true);
    try {
      await api.resetAuction(activeEvent._id);
      showToast('Auction reset!');
      await loadAll();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setResetting(false); }
  };

  const kpis = [
    { label: 'Players', value: stats ? total : '-', sub: 'in this auction', c: 'var(--text)' },
    { label: 'Sold', value: stats ? sold : '-', sub: `${pct}% done`, c: 'var(--green)' },
    { label: 'Unsold', value: stats ? unsold : '-', sub: 'no bids', c: 'var(--red)' },
    { label: 'Available', value: stats ? available : '-', sub: 'still to come', c: 'var(--accent)' },
    { label: 'Teams', value: stats?.teamCount ?? '-', sub: 'playing', c: 'var(--accent2, #38d9f5)' },
    { label: 'Spent', value: stats ? formatCurrency(stats.totalBudgetSpent) : '-', sub: 'across all teams', c: 'var(--gold)', sm: true },
  ];

  const actions = [
    { label: 'Live Auction', icon: '🏏', page: 'auction', primary: true },
    { label: 'Players', icon: '👤', page: 'players' },
    { label: 'Teams', icon: '🛡️', page: 'teams' },
    { label: 'History', icon: '📋', page: 'history' },
    { label: 'Auctions', icon: '🏆', page: 'events' },
    { label: 'Settings', icon: '⚙️', page: 'settings' },
  ];

  const statusClass = activeEvent?.status === 'Active' ? 'live' : activeEvent?.status === 'Completed' ? 'done' : '';

  if (view === 'form') {
    return <RegistrationFormBuilder onBack={() => setView('home')} />;
  }

  return (
    <div className="db">
      <style>{CSS}</style>

      {/* ── Hero ── */}
      {activeEvent ? (
        <section className="db-hero">
          <div className="db-hero-in">
            <div className="db-banner">
              {activeEvent.logo ? <img src={activeEvent.logo} alt={activeEvent.name} /> : <div className="db-banner-fb">🏏</div>}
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
              <button className="db-btn primary" onClick={() => setPage('auction')}>🏏 Go live</button>
              <a className="db-btn" href={viewerUrl} target="_blank" rel="noreferrer">📡 Open viewer</a>
              <button className="db-btn" onClick={handleReset} disabled={resetting}>{resetting ? '⏳ Resetting…' : '🔄 Reset'}</button>
            </div>
          </div>
        </section>
      ) : (
        <div className="db-empty" onClick={() => setPage('events')}>
          <span style={{ fontSize: '2rem' }}>🏆</span>
          <div style={{ flex: 1 }}><b>No auction selected</b><span>Tap to pick an auction event</span></div>
          <span style={{ color: 'var(--accent)', fontSize: '1.4rem' }}>›</span>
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
          <div className="db-card-h"><h3>Recent results</h3><button className="db-link" onClick={() => setPage('history')}>All ›</button></div>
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
        <div className="db-card-h"><h3>Teams and purse</h3><button className="db-link" onClick={() => setPage('teams')}>Manage ›</button></div>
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
            <em>{a.icon}</em>{a.label}
          </button>
        ))}
      </section>

      {/* ── Sponsors ── */}
      {activeEvent && <SponsorManager />}

      {/* ── Team portal codes and player registration ── */}
      {activeEvent && <TeamAccessManager />}
      {activeEvent && <RegistrationManager onCustomize={() => { setView('form'); window.scrollTo?.(0, 0); }} />}

      {/* ── Viewer link ── */}
      {activeEvent && (
        <section className="db-card">
          <div className="db-card-h"><h3>Public viewer link</h3></div>
          <div className="db-link-box">
            <span>{viewerUrl}</span>
            <button className={`db-copy${copied ? ' ok' : ''}`} onClick={copyViewerLink}>{copied ? '✅ Copied' : '📋 Copy'}</button>
          </div>
          <div style={{ fontSize: '.72rem', color: 'var(--text3)', marginTop: 8 }}>Read-only, refreshes by itself, no login needed</div>
        </section>
      )}
    </div>
  );
}