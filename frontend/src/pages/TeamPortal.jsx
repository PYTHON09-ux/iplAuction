import { useEffect, useRef, useState } from 'react';
import { api, formatCurrency } from '../utils/api';

const KEY = 'team_token';
const dv = t => (/[\u0900-\u097F]/.test(t || '') ? ' dv' : '');
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.tp,.tp *{box-sizing:border-box}
.tp{--disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI',sans-serif;--body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --bg:#060d24;--surface:#0d1a40;--surface2:#142456;--line:rgba(255,255,255,.1);--text:#eaf0fb;--muted:#9fb0d6;--faint:#6a7ba3;
  --ok:#34d399;--bad:#f87171;--gold:#ffb81c;--orange:#f58220;--blue:#1e5bd8;--tc:#1e5bd8;
  min-height:100vh;min-height:100dvh;background:var(--bg);color:var(--text);font-family:var(--body);font-size:14px;-webkit-font-smoothing:antialiased}
@media (prefers-color-scheme:light){.tp{--bg:#eef2f9;--surface:#fff;--surface2:#f1f5fc;--line:rgba(11,27,77,.12);--text:#0b1b4d;--muted:#4d5f8a;--faint:#8793b3;--ok:#0f9d6a;--bad:#c81e3a;--gold:#b45309}}
.tp button{font-family:inherit;color:inherit}
.dv{font-style:normal!important;line-height:1.4!important}

/* login */
.tp-login{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(120% 90% at 50% 0%,#17307f,#060d24 70%)}
.tp-login-card{width:100%;max-width:400px;background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:28px 24px;box-shadow:0 24px 70px rgba(0,0,0,.45);text-align:center}
.tp-login-card h1{margin:12px 0 4px;font-family:var(--disp);font-style:italic;font-weight:800;font-size:2.3rem;line-height:1.2}
.tp-login-card p{margin:0 0 18px;color:var(--muted);line-height:1.5}
.tp-code{width:100%;text-align:center;letter-spacing:.35em;font-family:ui-monospace,Consolas,monospace;font-size:1.6rem;font-weight:700;text-transform:uppercase;padding:14px;border-radius:12px;border:1.5px solid var(--line);background:var(--surface2);color:var(--text);outline:none}
.tp-code:focus{border-color:var(--orange)}
.tp-btn{width:100%;margin-top:12px;padding:14px;border-radius:12px;border:0;background:linear-gradient(120deg,var(--orange),#ff9a3d);color:#fff;font-weight:800;font-size:1rem;cursor:pointer;min-height:48px}
.tp-btn:disabled{opacity:.6}
.tp-err{margin-top:12px;color:var(--bad);font-size:.88rem;line-height:1.4}
.tp-logo{width:68px;height:68px;border-radius:16px;object-fit:contain;margin:0 auto;display:block}

/* page */
.tp-wrap{max-width:1000px;margin:0 auto;padding:14px 14px 40px;display:flex;flex-direction:column;gap:14px}
.tp-head{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:16px;color:#fff;background:linear-gradient(120deg,color-mix(in srgb,var(--tc) 80%,#050b22),color-mix(in srgb,var(--tc) 35%,#050b22));border:1px solid rgba(255,255,255,.12)}
.tp-head img{width:52px;height:52px;border-radius:12px;object-fit:cover;background:rgba(255,255,255,.15);flex:none}
.tp-mono{width:52px;height:52px;border-radius:12px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:800;font-size:1.3rem;flex:none}
.tp-head-t{flex:1;min-width:0}
.tp-head-t b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.7rem;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp-head-t span{font-size:.8rem;opacity:.85}
.tp-out{padding:9px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font-weight:700;cursor:pointer;min-height:40px}

.tp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.tp-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px;min-width:0}
.tp-k{font-size:.72rem;font-weight:700;color:var(--muted);letter-spacing:.04em}
.tp-v{margin-top:6px;font-family:var(--disp);font-style:italic;font-weight:800;line-height:1.1;font-size:clamp(1.8rem,3.4vw,2.6rem);font-variant-numeric:tabular-nums}
.tp-s{margin-top:4px;color:var(--faint);font-size:.76rem;line-height:1.4}
.tp-hero{grid-column:span 2;background:linear-gradient(135deg,rgba(255,184,28,.16),rgba(245,130,32,.06));border-color:rgba(255,184,28,.5)}
.tp-hero .tp-v{color:var(--gold);font-size:clamp(2.4rem,5vw,3.8rem)}
.tp-bar{height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:10px}
.tp-bar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,var(--blue),var(--orange));transition:width .5s}

.tp-calc{display:flex;flex-direction:column;gap:8px}
.tp-calc div{display:flex;justify-content:space-between;gap:12px;padding:9px 12px;border-radius:10px;background:var(--surface2);font-size:.88rem;line-height:1.4}
.tp-calc div b{font-variant-numeric:tabular-nums;white-space:nowrap}
.tp-calc .sum{background:rgba(255,184,28,.14);border:1px solid rgba(255,184,28,.45);font-weight:700}
.tp-calc .sum b{color:var(--gold);font-size:1.05rem}
.tp-note{margin-top:10px;color:var(--faint);font-size:.78rem;line-height:1.5}

.tp-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.tp-h h2{margin:0;font-family:var(--disp);font-size:1.25rem;font-weight:700}
.tp-search{padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);color:var(--text);outline:none;min-width:0;width:200px;max-width:100%}

/* live */
.tp-live{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.tp-live-ph{width:76px;height:76px;border-radius:14px;overflow:hidden;background:var(--surface2);flex:none;display:flex;align-items:center;justify-content:center;font-weight:800}
.tp-live-ph img{width:100%;height:100%;object-fit:cover}
.tp-live-m{flex:1;min-width:150px}
.tp-live-m b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.7rem;line-height:1.25;overflow-wrap:anywhere}
.tp-live-bid{text-align:right}
.tp-live-bid b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;font-size:2.4rem;line-height:1.1;color:var(--gold)}
.tp-tag{display:inline-block;padding:3px 10px;border-radius:99px;font-size:.72rem;font-weight:700;background:var(--surface2);color:var(--muted)}
.tp-tag.ok{background:rgba(52,211,153,.15);color:var(--ok)}
.tp-tag.bad{background:rgba(248,113,113,.15);color:var(--bad)}
.tp-tag.gold{background:rgba(255,184,28,.18);color:var(--gold)}

/* lists */
.tp-list{display:flex;flex-direction:column}
.tp-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.tp-row:last-child{border-bottom:0}
.tp-av{width:44px;height:44px;border-radius:50%;overflow:hidden;background:var(--surface2);flex:none;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.8rem}
.tp-av img{width:100%;height:100%;object-fit:cover}
.tp-row-m{flex:1;min-width:0}
.tp-row-m b{display:block;font-size:.95rem;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp-row-m span{font-size:.76rem;color:var(--muted)}
.tp-row-e{text-align:right;flex:none}
.tp-row-e b{display:block;font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.25rem;line-height:1.2}
.tp-empty{padding:26px 0;text-align:center;color:var(--faint)}

@media (max-width:760px){
  .tp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tp-hero{grid-column:1/-1}
  .tp-search{width:130px}
  .tp-live-bid{text-align:left;width:100%}
}
`;

function Avatar({ p }) {
  return <div className="tp-av">{p.imageUrl ? <img src={p.imageUrl} alt="" /> : initials(p.name)}</div>;
}

export default function TeamPortal() {
  const [token, setToken] = useState(() => localStorage.getItem(KEY) || '');
  const [data, setData] = useState(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const timer = useRef(null);

  useEffect(() => { document.title = 'Team portal'; }, []);

  const logoutLocal = (msg = '') => {
    localStorage.removeItem(KEY);
    setToken(''); setData(null); setErr(msg);
  };

  const load = async () => {
    try { setData(await api.teamMe()); setErr(''); }
    catch (e) { if (e.status === 401) logoutLocal(e.message); }
  };

  useEffect(() => {
    if (!token) return;
    load();
    timer.current = setInterval(load, 4000);
    return () => clearInterval(timer.current);
  }, [token]); // eslint-disable-line

  const login = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api.teamLogin(code);
      localStorage.setItem(KEY, r.token);
      setToken(r.token); setCode('');
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  };

  const logout = async () => { await api.teamLogout(); logoutLocal(); };

  /* ───── login screen ───── */
  if (!token || !data) {
    return (
      <div className="tp">
        <style>{CSS}</style>
        <div className="tp-login">
          <form className="tp-login-card" onSubmit={login}>
            <div style={{ fontSize: '2.6rem' }}>🏏</div>
            <h1>Team portal</h1>
            <p>{token ? 'Loading your team…' : 'Enter the code your organiser gave your team'}</p>
            {!token && (
              <>
                <input className="tp-code" value={code} onChange={e => setCode(e.target.value)} placeholder="CODE" maxLength={10} autoFocus autoCapitalize="characters" autoComplete="off" spellCheck="false" />
                <button className="tp-btn" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Enter'}</button>
              </>
            )}
            {err && <div className="tp-err">{err}</div>}
          </form>
        </div>
      </div>
    );
  }

  const { team, event, purse, squad, bidPower: bp, live, upcoming } = data;
  const spentPct = purse.budget ? Math.min(100, Math.round((purse.spent / purse.budget) * 100)) : 0;
  const filled = squad.max ? Math.min(100, Math.round((squad.have / squad.max) * 100)) : 0;
  const list = upcoming.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const full = squad.needed === 0;

  return (
    <div className="tp" style={{ '--tc': team.color || '#1e5bd8' }}>
      <style>{CSS}</style>
      <div className="tp-wrap">
        <header className="tp-head">
          {team.logo ? <img src={team.logo} alt="" /> : <div className="tp-mono">{initials(team.shortName || team.name)}</div>}
          <div className="tp-head-t">
            <b className={dv(team.name).trim()}>{team.name}</b>
            <span>{event?.name}{event?.season ? `, season ${event.season}` : ''}</span>
          </div>
          <button className="tp-out" onClick={logout}>Log out</button>
        </header>

        {/* money and squad */}
        <section className="tp-grid">
          <div className="tp-card tp-hero">
            <div className="tp-k">Highest bid you can place now</div>
            <div className="tp-v">{full ? 'Squad complete' : formatCurrency(bp.maxBid)}</div>
            <div className="tp-s">{full ? 'Your squad is full, no more bids are needed.' : `Keeps enough purse to still sign ${bp.reservedSlots} more player${bp.reservedSlots === 1 ? '' : 's'}.`}</div>
          </div>
          <div className="tp-card">
            <div className="tp-k">Purse left</div>
            <div className="tp-v" style={{ color: 'var(--ok)' }}>{formatCurrency(purse.remaining)}</div>
            <div className="tp-bar"><i style={{ width: `${spentPct}%` }} /></div>
            <div className="tp-s">Spent {formatCurrency(purse.spent)} of {formatCurrency(purse.budget)}</div>
          </div>
          <div className="tp-card">
            <div className="tp-k">Squad</div>
            <div className="tp-v">{squad.have} / {squad.max}</div>
            <div className="tp-bar"><i style={{ width: `${filled}%` }} /></div>
            <div className="tp-s">{full ? 'Complete' : `${squad.needed} more player${squad.needed === 1 ? '' : 's'} needed`}</div>
          </div>
        </section>

        {/* live */}
        <section className="tp-card">
          <div className="tp-h"><h2>On the block now</h2>{live && <span className={`tp-tag ${live.status === 'Paused' ? 'gold' : 'bad'}`}>{live.status === 'Paused' ? 'Paused' : 'Live'}</span>}</div>
          {live ? (
            <div className="tp-live">
              <div className="tp-live-ph">{live.player.imageUrl ? <img src={live.player.imageUrl} alt="" /> : initials(live.player.name)}</div>
              <div className="tp-live-m">
                <b className={dv(live.player.name).trim()}>{live.player.name}</b>
                <span style={{ color: 'var(--muted)', fontSize: '.82rem' }}>{[live.player.role, live.player.battingStyle].filter(Boolean).join(', ')} · base {formatCurrency(live.basePrice)}</span>
                <div style={{ marginTop: 8 }}>
                  {live.status === 'Paused' ? <span className="tp-tag gold">Auction paused</span>
                    : live.youLead ? <span className="tp-tag ok">You are leading</span>
                    : live.canBid ? <span className="tp-tag ok">You can still bid</span>
                    : <span className="tp-tag bad">Above your highest bid</span>}
                  {live.leadingTeam && !live.youLead && <span className="tp-tag" style={{ marginLeft: 6 }}>Leading: {live.leadingTeam}</span>}
                </div>
              </div>
              <div className="tp-live-bid"><span className="tp-k">Current bid</span><b>{formatCurrency(live.currentBid)}</b><span className="tp-s">{live.bids} bid{live.bids === 1 ? '' : 's'}</span></div>
            </div>
          ) : <div className="tp-empty">No player is on the block right now</div>}
        </section>

        {/* how it is worked out */}
        <section className="tp-card">
          <div className="tp-h"><h2>How your highest bid is worked out</h2></div>
          <div className="tp-calc">
            <div><span>Purse left</span><b>{formatCurrency(purse.remaining)}</b></div>
            <div><span>Kept for {bp.reservedSlots} other empty slot{bp.reservedSlots === 1 ? '' : 's'} at {formatCurrency(bp.baseForReserve)} base each</span><b>− {formatCurrency(bp.reserve)}</b></div>
            <div className="sum"><span>Highest bid you can place</span><b>{formatCurrency(full ? 0 : bp.maxBid)}</b></div>
          </div>
          {!full && (
            <>
              <div className="tp-calc" style={{ marginTop: 14 }}>
                <div><span>Players you still need</span><b>{squad.needed}</b></div>
                <div><span>Cheapest way to fill them (lowest base prices available)</span><b>{formatCurrency(bp.minToComplete)}</b></div>
                <div><span>Cash left over after that, for bidding wars</span><b style={{ color: bp.spareAfterMinimum < 0 ? 'var(--bad)' : 'var(--ok)' }}>{formatCurrency(bp.spareAfterMinimum)}</b></div>
                <div><span>Lowest / average base price still available</span><b>{formatCurrency(bp.cheapestBase)} / {formatCurrency(bp.averageBase)}</b></div>
              </div>
              {bp.notEnoughPlayers && <div className="tp-note">Only {bp.availableCount} players are left, fewer than the {squad.needed} you need.</div>}
              {bp.spareAfterMinimum < 0 && <div className="tp-note">Your purse is below the cheapest possible squad. Talk to the organiser.</div>}
            </>
          )}
        </section>

        {/* squad */}
        <section className="tp-card">
          <div className="tp-h"><h2>My squad</h2><span className="tp-tag">{squad.have} player{squad.have === 1 ? '' : 's'}</span></div>
          {squad.players.length === 0 ? <div className="tp-empty">No players bought yet</div> : (
            <div className="tp-list">
              {squad.players.map(p => (
                <div key={p._id} className="tp-row">
                  <Avatar p={p} />
                  <div className="tp-row-m"><b className={dv(p.name).trim()}>{p.name}</b><span>{p.role}</span></div>
                  <div className="tp-row-e"><b style={{ color: 'var(--gold)' }}>{formatCurrency(p.soldPrice)}</b></div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* upcoming */}
        <section className="tp-card">
          <div className="tp-h">
            <h2>Upcoming players <span className="tp-tag" style={{ marginLeft: 6 }}>{upcoming.length}</span></h2>
            <input className="tp-search" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          {list.length === 0 ? <div className="tp-empty">{upcoming.length ? 'No player matches' : 'All players have been auctioned'}</div> : (
            <div className="tp-list">
              {list.map((p, i) => (
                <div key={p._id} className="tp-row">
                  <Avatar p={p} />
                  <div className="tp-row-m">
                    <b className={dv(p.name).trim()}>{p.name}</b>
                    <span>{[p.role, p.battingStyle, p.stats?.runs > 0 && `${p.stats.runs} runs`, p.stats?.wickets > 0 && `${p.stats.wickets} wkts`].filter(Boolean).join(', ')}</span>
                  </div>
                  <div className="tp-row-e">
                    <b>{formatCurrency(p.basePrice)}</b>
                    {full ? null : p.affordable ? <span className="tp-tag ok">In reach</span> : <span className="tp-tag bad">Above your max</span>}
                    {!q && i < 3 && <div><span className="tp-tag gold" style={{ marginTop: 4 }}>Next up</span></div>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="tp-note">The organiser picks who comes next, so "Next up" shows the first players in the auction order.</div>
        </section>
      </div>
    </div>
  );
}