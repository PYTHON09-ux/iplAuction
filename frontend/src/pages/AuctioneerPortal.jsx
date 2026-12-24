import { useEffect, useState } from 'react';
import { api, formatCurrency, ROLE_COLORS } from '../utils/api';
import { broadcastApi } from '../utils/broadcastApi';

/* Auctioneer desk, opened at /viewer/AUCTIONEER and signed in with the auctioneer code.
   It shows the player on the block, every bid, and for each team whether it is still in or out. */

const SESSION_KEY = 'auc-desk-session';
const dv = t => (/[\u0900-\u097F]/.test(t || '') ? ' dv' : '');
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const idOf = (v) => String(v && v._id ? v._id : v || '');

const readSession = () => {
  try {
    const v = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    return v && v.eventToken && v.key ? v : null;
  } catch (e) { return null; }
};

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.apt,.apt *,.apt *::before,.apt *::after{box-sizing:border-box}
.apt{
  --disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI','Mangal','Arial Narrow',sans-serif;
  --body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --r:14px;--r-sm:9px;
  --bg:#060a14;--surface:#0d1424;--surface2:#141d33;--line:rgba(255,255,255,.08);--line2:rgba(255,255,255,.16);
  --text:#edf1fa;--muted:#98a6c6;--faint:#62708f;
  --ok:#3ecf8e;--ok-bg:rgba(62,207,142,.12);--ok-line:rgba(62,207,142,.35);
  --bad:#f0616d;--bad-bg:rgba(240,97,109,.12);--bad-line:rgba(240,97,109,.32);
  --warn:#e8b84a;--warn-bg:rgba(232,184,74,.12);--gold:#e8b84a;--accent:#3b82f6;
  --pn1:#0f2a6b;--pn2:#08122e;
  color-scheme:dark;
  min-height:100vh;background:var(--bg);color:var(--text);font-family:var(--body);font-size:14px;-webkit-font-smoothing:antialiased;
}
.apt[data-theme=light]{
  --bg:#edf0f6;--surface:#ffffff;--surface2:#f2f5fa;--line:rgba(12,24,60,.1);--line2:rgba(12,24,60,.2);
  --text:#0c1838;--muted:#4f5e86;--faint:#8793b3;
  --ok:#0f9b6a;--ok-bg:rgba(15,155,106,.1);--ok-line:rgba(15,155,106,.35);
  --bad:#c8283c;--bad-bg:rgba(200,40,60,.08);--bad-line:rgba(200,40,60,.3);
  --warn:#b7791f;--warn-bg:rgba(232,184,74,.16);--gold:#c08a14;--accent:#1e5bd8;
  color-scheme:light;
}
.apt button{font-family:inherit;color:inherit}
.apt :focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.apt .dv{line-height:1.4!important;font-weight:700}
@keyframes aptPulse{50%{opacity:.3}}
@keyframes aptFlash{from{background:color-mix(in srgb,var(--gold) 38%,transparent)}to{background:transparent}}
@media (prefers-reduced-motion:reduce){.apt *{animation-duration:.01ms!important;animation-iteration-count:1!important}}

.apt-head{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:12px;padding:10px 18px;background:var(--surface);border-bottom:1px solid var(--line)}
.apt-brand{flex:1;min-width:0;display:flex;align-items:center;gap:10px}
.apt-mark{width:5px;height:32px;border-radius:2px;background:linear-gradient(180deg,var(--gold),var(--accent));flex:none}
.apt-brand small{display:block;color:var(--muted);font-size:12px}
.apt-brand b{display:block;font-family:var(--disp);font-size:1.3rem;font-weight:700;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.apt-tools{display:flex;align-items:center;gap:8px}
.apt-clock{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums}
.apt-ibtn{height:36px;padding:0 12px;border-radius:9px;border:1px solid var(--line);background:var(--surface2);cursor:pointer;color:var(--muted);font-size:13px;font-weight:600}
.apt-ibtn:hover{color:var(--text);border-color:var(--line2)}
.apt-chip{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:6px;font-size:12px;font-weight:700;background:var(--surface2);color:var(--muted);border:1px solid var(--line)}
.apt-chip.live{background:var(--bad);color:#fff;border-color:transparent}
.apt-chip.hold{background:var(--warn-bg);color:var(--warn);border-color:var(--warn)}
.apt-dot{width:7px;height:7px;border-radius:50%;background:#fff;animation:aptPulse 1.3s ease-in-out infinite}

.apt-wrap{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:14px;padding:14px 18px 24px;max-width:1500px;margin:0 auto}
.apt-col{display:flex;flex-direction:column;gap:14px;min-width:0}
.apt-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
.apt-card>h2{margin:0;padding:12px 16px;font-size:13px;font-weight:700;color:var(--muted);border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:10px}
.apt-pad{padding:16px}
.apt-err{margin:12px 18px 0;padding:10px 14px;border-radius:var(--r-sm);background:var(--bad-bg);border:1px solid var(--bad-line);color:var(--bad)}

.apt-block{display:flex;gap:14px;align-items:center}
.apt-photo{flex:none;width:clamp(86px,9vw,130px);height:clamp(86px,9vw,130px);border-radius:12px;overflow:hidden;background:linear-gradient(160deg,var(--pn1),var(--pn2));display:flex;align-items:center;justify-content:center;color:#fff;font-family:var(--disp);font-weight:800;font-size:2rem}
.apt-photo img{width:100%;height:100%;object-fit:contain}
.apt-role{display:inline-block;padding:3px 10px;border-radius:4px;font-size:12px;font-weight:700;border:1px solid currentColor}
.apt-pname{font-family:var(--disp);font-weight:800;line-height:1.12;font-size:clamp(1.9rem,3.4vw,3rem);overflow-wrap:anywhere;margin:6px 0 2px}
.apt-sub{color:var(--muted);font-size:13px;line-height:1.5}
.apt-bid{margin-top:14px;padding:14px 16px;border-radius:var(--r);background:var(--surface2);border:1px solid var(--line);border-left:5px solid var(--gold)}
.apt-bid small{display:block;color:var(--muted);font-size:12px;font-weight:600}
.apt-bidamt{font-family:var(--disp);font-weight:800;line-height:1.05;font-size:clamp(2.8rem,6vw,4.8rem);color:var(--gold);font-variant-numeric:tabular-nums;display:inline-block;border-radius:6px;animation:aptFlash .8s ease-out}
.apt-lead{display:flex;align-items:center;gap:10px;margin-top:4px;font-weight:700}
.apt-need{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line2);color:var(--muted);font-size:13px}
.apt-need b{color:var(--text)}
.apt-kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
.apt-kv div{padding:9px 12px;border-radius:var(--r-sm);background:var(--surface2);border:1px solid var(--line)}
.apt-kv small{display:block;color:var(--muted);font-size:12px}
.apt-kv b{font-family:var(--disp);font-size:1.4rem;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums}

.apt-ladder{max-height:340px;overflow-y:auto}
.apt-bidrow{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 16px;border-bottom:1px solid var(--line)}
.apt-bidrow:last-child{border-bottom:0}
.apt-bidrow.top{background:var(--ok-bg)}
.apt-bidrow .n{color:var(--faint);font-size:12px;font-variant-numeric:tabular-nums;min-width:22px}
.apt-bidrow b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.apt-bidrow small{color:var(--muted);font-size:12px}
.apt-bidrow .amt{text-align:right;font-family:var(--disp);font-weight:700;font-size:1.3rem;font-variant-numeric:tabular-nums}
.apt-bidrow.top .amt{color:var(--ok)}
.apt-bidrow .amt small{display:block;font-family:var(--body);font-size:11px;font-weight:500}

.apt-sum{display:flex;gap:8px;flex-wrap:wrap}
.apt-pill{padding:4px 12px;border-radius:99px;font-size:12px;font-weight:700}
.apt-pill.lead{background:var(--warn-bg);color:var(--warn)}
.apt-pill.in{background:var(--ok-bg);color:var(--ok)}
.apt-pill.out{background:var(--bad-bg);color:var(--bad)}
.apt-pill.idle{background:var(--surface2);color:var(--muted)}

.apt-team{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:6px 14px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line);border-left:4px solid transparent}
.apt-team:last-child{border-bottom:0}
.apt-team.lead{border-left-color:var(--gold);background:var(--warn-bg)}
.apt-team.in{border-left-color:var(--ok)}
.apt-team.out{border-left-color:var(--bad)}
.apt-team.out .apt-tname,.apt-team.out .apt-purse{opacity:.6}
.apt-logo{width:44px;height:44px;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:var(--disp);font-weight:800;color:#fff;font-size:1.05rem}
.apt-logo img{width:100%;height:100%;object-fit:cover}
.apt-tname b{display:block;font-weight:700;font-size:15px;overflow-wrap:anywhere}
.apt-tname small{display:block;color:var(--muted);font-size:12px;line-height:1.5}
.apt-purse{text-align:right;font-variant-numeric:tabular-nums}
.apt-purse b{display:block;font-family:var(--disp);font-size:1.45rem;font-weight:700;line-height:1.15}
.apt-purse small{color:var(--muted);font-size:12px}
.apt-tact{display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:96px}
.apt-st{padding:4px 12px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap}
.apt-st.lead{background:var(--gold);color:#101828}
.apt-st.in{background:var(--ok-bg);color:var(--ok);border:1px solid var(--ok-line)}
.apt-st.out{background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad-line)}
.apt-st.idle{background:var(--surface2);color:var(--muted);border:1px solid var(--line)}
.apt-tog{padding:4px 10px;border-radius:8px;border:1px solid var(--line2);background:var(--surface2);font-size:12px;font-weight:600;cursor:pointer}
.apt-tog:hover:not(:disabled){border-color:var(--text)}
.apt-tog:disabled{opacity:.4;cursor:not-allowed}

.apt-next{display:flex;align-items:center;gap:12px;padding:12px 16px}
.apt-next .apt-photo{width:52px;height:52px;font-size:1.1rem;border-radius:9px}
.apt-next b{display:block;font-size:15px}
.apt-next small{color:var(--muted)}
.apt-empty{padding:26px 16px;text-align:center;color:var(--faint)}

.apt-login{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.apt-login form{width:100%;max-width:380px;background:var(--surface);border:1px solid var(--line2);border-radius:18px;padding:28px 24px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.apt-login h1{margin:0 0 4px;font-family:var(--disp);font-size:2rem;font-weight:800;line-height:1.15}
.apt-login p{margin:0 0 18px;color:var(--muted);line-height:1.5}
.apt-login input{width:100%;padding:13px 14px;border-radius:10px;border:1px solid var(--line2);background:var(--surface2);color:var(--text);font:inherit;font-size:1.4rem;letter-spacing:.22em;text-align:center;text-transform:uppercase;margin-bottom:12px}
.apt-login button{width:100%;padding:13px;border-radius:10px;border:0;background:var(--gold);color:#101828;font-weight:700;font-size:15px;cursor:pointer}
.apt-login button:disabled{opacity:.5;cursor:not-allowed}

@media (max-width:980px){
  .apt-wrap{grid-template-columns:1fr;padding:12px 12px 24px}
  .apt-head{padding:8px 12px}
  .apt-clock{display:none}
}
@media (max-width:560px){
  .apt-team{grid-template-columns:auto minmax(0,1fr) auto}
  .apt-purse{grid-column:2;text-align:left}
  .apt-tact{grid-column:3;grid-row:1 / span 2}
  .apt-block{flex-direction:column;align-items:flex-start}
}
`;

function useStyles() {
  useEffect(() => {
    const id = 'apt-styles';
    document.getElementById(id)?.remove();
    const s = document.createElement('style');
    s.id = id;
    s.textContent = CSS;
    document.head.appendChild(s);
    return () => s.remove();
  }, []);
}

/* in or out of the bidding for the player on the block, and why.
   `power` is the server's own check (the same rules a real bid goes through: purse kept for the rest of the squad,
   category limits, bid step). The two simple rules below are only a fallback when that check is not available. */
function teamStatus(t, ctx) {
  const { onBlock, currentBid, leadId, outSet, power } = ctx;
  if (!onBlock) return { k: 'idle', label: 'Waiting', why: 'No player on the block', auto: true };
  if (leadId && String(t._id) === leadId) return { k: 'lead', label: 'Leading', why: 'Holds the highest bid', auto: true };
  const pw = power.get(String(t._id));
  if (pw) {
    if (!pw.canBid) return { k: 'out', label: 'Out', why: pw.reason || 'Cannot place a valid bid', auto: true };
  } else {
    if (t.maxPlayers && (t.players?.length ?? 0) >= t.maxPlayers) return { k: 'out', label: 'Out', why: 'Squad is full', auto: true };
    if ((t.remainingBudget ?? 0) <= currentBid) return { k: 'out', label: 'Out', why: 'Purse is below the bid', auto: true };
  }
  if (outSet.has(String(t._id))) return { k: 'out', label: 'Out', why: 'Marked out by the auctioneer', auto: false };
  return { k: 'in', label: 'In', why: 'Can still bid', auto: false };
}
const ORDER = { lead: 0, in: 1, out: 2, idle: 3 };

const timeOf = (v) => {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export default function AuctioneerPortal() {
  useStyles();
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('vp-theme') || 'dark'; } catch (e) { return 'dark'; } });
  const [auth, setAuth] = useState(readSession);

  const toggleTheme = () => setTheme(t => {
    const n = t === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('vp-theme', n); } catch (e) { /* not saved */ }
    return n;
  });
  const logout = () => { try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } setAuth(null); };

  return (
    <div className="apt" data-theme={theme}>
      {auth
        ? <Desk auth={auth} onLogout={logout} onTheme={toggleTheme} />
        : <Login onLogin={setAuth} />}
    </div>
  );
}

function Login({ onLogin }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true); setErr('');
    try {
      const r = await broadcastApi.auctioneerLogin(code.trim());
      const s = { eventToken: r.eventToken, key: r.key };
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e2) { /* session not kept */ }
      onLogin(s);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="apt-login">
      <form onSubmit={submit}>
        <h1>Auctioneer desk</h1>
        <p>Enter the code you were given to see every team's bids and who is still in.</p>
        <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="CODE" maxLength={12}
          autoFocus autoComplete="off" aria-label="Auctioneer code" />
        {err && <div className="apt-err" style={{ margin: '0 0 12px' }}>{err}</div>}
        <button type="submit" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Open the desk'}</button>
      </form>
    </div>
  );
}

function Desk({ auth, onLogout, onTheme }) {
  const [data, setData] = useState(null);
  const [marks, setMarks] = useState({ outSession: '', outTeams: [] });
  const [err, setErr] = useState('');
  const [updated, setUpdated] = useState(null);
  const [busyTeam, setBusyTeam] = useState('');

  useEffect(() => {
    let alive = true;
    const pull = async () => {
      try {
        const d = await api.getEventLive(auth.eventToken);
        if (alive) { setData(d); setErr(''); setUpdated(new Date()); }
      } catch (e) { if (alive) setErr(e.message); }
    };
    const pullMarks = async () => {
      try {
        const m = await broadcastApi.auctioneerState(auth.eventToken, auth.key);
        if (alive) setMarks(m);
      } catch (e) {
        if (alive && /session expired/i.test(e.message)) onLogout();
      }
    };
    pull(); pullMarks();
    const a = setInterval(pull, 2000);
    const b = setInterval(pullMarks, 3000);
    return () => { alive = false; clearInterval(a); clearInterval(b); };
  }, [auth]); // eslint-disable-line

  if (!data) {
    return (
      <div className="apt-login">
        <div style={{ textAlign: 'center', color: 'var(--muted)' }}>
          {err ? <><div className="apt-err" style={{ margin: '0 0 12px' }}>{err}</div><button className="apt-ibtn" onClick={onLogout}>Sign out</button></> : 'Loading the auction…'}
        </div>
      </div>
    );
  }

  const { event, teams = [], players = [], currentSession: cur, history = [], stats = {} } = data;
  const status = cur?.status;
  const onBlock = !!cur && status !== 'Sold' && status !== 'Unsold';
  const paused = status === 'Paused';
  const player = cur?.player;
  const bids = cur?.bids || [];
  const currentBid = cur?.currentBid ?? 0;
  const leadId = cur?.currentBidTeam ? idOf(cur.currentBidTeam) : '';
  const outSet = new Set(onBlock && marks.outSession === String(cur._id) ? marks.outTeams : []);
  const desk = marks.desk && cur && marks.desk.sessionId === String(cur._id) ? marks.desk : null;
  const power = new Map((desk?.teams || []).map(x => [x.teamId, x]));
  const inc = desk?.minBidIncrement || 0;
  const ctx = { onBlock, currentBid, leadId, outSet, power };

  const rows = teams.map(t => {
    const mine = bids.filter(b => idOf(b.team) === String(t._id));
    return { t, st: teamStatus(t, ctx), count: mine.length, lastBid: mine.length ? mine[mine.length - 1].amount : null };
  }).sort((a, b) => (ORDER[a.st.k] - ORDER[b.st.k]) || ((b.t.remainingBudget ?? 0) - (a.t.remainingBudget ?? 0)));

  const tally = (k) => rows.filter(r => r.st.k === k).length;
  const nextUp = players.find(p => p.status === 'Available' && p.inAuction !== false && (!player || p._id !== player._id));
  const topSale = history.filter(h => h.status === 'Sold').reduce((m, h) => (h.currentBid > (m?.currentBid ?? -1) ? h : m), null);
  const lastResult = history[0];
  const roleColor = player ? (ROLE_COLORS[player.role] || '#f5a623') : '#f5a623';
  const details = player ? [player.battingStyle, player.bowlingStyle, player.nationality, player.age && `Age ${player.age}`].filter(Boolean) : [];
  const leadTeam = teams.find(t => String(t._id) === leadId);

  const toggleOut = async (t, out) => {
    if (!onBlock) return;
    setBusyTeam(String(t._id)); setErr('');
    try { const r = await broadcastApi.setOut(auth.eventToken, auth.key, { sessionId: String(cur._id), teamId: String(t._id), out }); setMarks(m => ({ ...m, ...r })); }
    catch (e) { if (/session expired/i.test(e.message)) onLogout(); else setErr(e.message); }
    finally { setBusyTeam(''); }
  };

  const ladder = bids.map((b, i) => ({ ...b, n: i + 1, step: b.amount - (i ? bids[i - 1].amount : (cur?.basePrice ?? player?.basePrice ?? 0)) })).reverse();

  return (
    <>
      <header className="apt-head">
        <div className="apt-brand">
          <i className="apt-mark" />
          <div style={{ minWidth: 0 }}><small>Auctioneer desk</small><b className={dv(event?.name).trim()}>{event?.name}</b></div>
        </div>
        <div className="apt-tools">
          <span className={`apt-chip${onBlock && !paused ? ' live' : paused ? ' hold' : ''}`}>
            {onBlock && !paused && <i className="apt-dot" />}
            {paused ? 'Paused' : onBlock ? 'Bidding live' : 'No player on the block'}
          </span>
          <span className="apt-clock">{updated?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          <button className="apt-ibtn" onClick={onTheme}>Theme</button>
          <button className="apt-ibtn" onClick={onLogout}>Sign out</button>
        </div>
      </header>

      {err && <div className="apt-err">{err}</div>}

      <div className="apt-wrap">
        <div className="apt-col">
          <section className="apt-card">
            <h2>{onBlock ? (paused ? 'On the block, auction paused' : 'On the block') : 'Between players'}</h2>
            <div className="apt-pad">
              {player && onBlock ? (
                <>
                  <div className="apt-block">
                    <div className="apt-photo">{player.imageUrl ? <img src={player.imageUrl} alt={player.name} /> : initials(player.name)}</div>
                    <div style={{ minWidth: 0 }}>
                      <span className="apt-role" style={{ color: roleColor }}>{player.role}</span>
                      <div className={`apt-pname${dv(player.name)}`}>{player.name}</div>
                      {details.length > 0 && <div className="apt-sub">{details.join(', ')}</div>}
                    </div>
                  </div>

                  <div className="apt-bid">
                    <small>{leadId ? 'Current bid' : 'Base price, no bids yet'}</small>
                    <div className="apt-bidamt" key={currentBid}>{formatCurrency(currentBid)}</div>
                    <div className="apt-lead">
                      {leadTeam
                        ? <><span className="apt-logo" style={{ width: 30, height: 30, borderRadius: 8, fontSize: '.8rem', background: leadTeam.color || '#172038' }}>{leadTeam.logo ? <img src={leadTeam.logo} alt="" /> : leadTeam.shortName}</span>
                          <span className={dv(leadTeam.name).trim()}>{leadTeam.name} is leading</span></>
                        : <span style={{ color: 'var(--muted)', fontWeight: 500 }}>Waiting for the first bid</span>}
                    </div>
                    <div className="apt-need">
                      {inc > 0 && leadId
                        ? <>Next bid must be at least <b>{formatCurrency(currentBid + inc)}</b> (step {formatCurrency(inc)}). </>
                        : <>Opening bid is <b>{formatCurrency(currentBid)}</b> or more{inc > 0 ? <> (step {formatCurrency(inc)})</> : null}. </>}
                      {tally('in') + tally('lead')} of {teams.length} teams can still bid.
                    </div>
                  </div>

                  <div className="apt-kv">
                    <div><small>Base price</small><b>{formatCurrency(cur?.basePrice ?? player.basePrice)}</b></div>
                    <div><small>Bids placed</small><b>{bids.length}</b></div>
                    {player.stats?.matches > 0 && <div><small>Matches</small><b>{player.stats.matches}</b></div>}
                    {player.stats?.runs > 0 && <div><small>Runs</small><b>{player.stats.runs}</b></div>}
                    {player.stats?.wickets > 0 && <div><small>Wickets</small><b>{player.stats.wickets}</b></div>}
                    {player.stats?.average > 0 && <div><small>Average</small><b>{player.stats.average}</b></div>}
                  </div>
                </>
              ) : lastResult ? (
                <div className="apt-block">
                  <div className="apt-photo">{lastResult.player?.imageUrl ? <img src={lastResult.player.imageUrl} alt="" /> : initials(lastResult.player?.name)}</div>
                  <div style={{ minWidth: 0 }}>
                    <span className="apt-role" style={{ color: lastResult.status === 'Sold' ? 'var(--ok)' : 'var(--bad)' }}>{lastResult.status === 'Sold' ? 'Last sold' : 'Last unsold'}</span>
                    <div className={`apt-pname${dv(lastResult.player?.name)}`}>{lastResult.player?.name}</div>
                    <div className="apt-sub">
                      {lastResult.status === 'Sold'
                        ? `${lastResult.currentBidTeamName || lastResult.currentBidTeam?.name || 'A team'} for ${formatCurrency(lastResult.currentBid)}`
                        : 'No bids received'}
                    </div>
                  </div>
                </div>
              ) : <div className="apt-empty">The auction has not started. The first player will appear here.</div>}
            </div>
          </section>

          {onBlock && (
            <section className="apt-card">
              <h2>Bids for {player?.name}<span style={{ fontWeight: 500 }}>{bids.length} so far</span></h2>
              {ladder.length === 0
                ? <div className="apt-empty">No bids yet.</div>
                : (
                  <div className="apt-ladder">
                    {ladder.map((b, i) => (
                      <div key={`${b.n}-${b.amount}`} className={`apt-bidrow${i === 0 ? ' top' : ''}`}>
                        <span className="n">{b.n}</span>
                        <div style={{ minWidth: 0 }}><b className={dv(b.teamName).trim()}>{b.teamName}</b>{timeOf(b.timestamp) && <small>{timeOf(b.timestamp)}</small>}</div>
                        <div className="amt">{formatCurrency(b.amount)}{b.step > 0 && <small>+{formatCurrency(b.step)}</small>}</div>
                      </div>
                    ))}
                  </div>
                )}
            </section>
          )}

          <section className="apt-card">
            <h2>Up next and progress</h2>
            {nextUp ? (
              <div className="apt-next">
                <div className="apt-photo">{nextUp.imageUrl ? <img src={nextUp.imageUrl} alt="" /> : initials(nextUp.name)}</div>
                <div style={{ minWidth: 0 }}>
                  <b className={dv(nextUp.name).trim()}>{nextUp.name}</b>
                  <small>{[nextUp.role, `base ${formatCurrency(nextUp.basePrice)}`].filter(Boolean).join(', ')}</small>
                </div>
              </div>
            ) : <div className="apt-empty">No players left in the queue.</div>}
            <div className="apt-pad" style={{ paddingTop: 0 }}>
              <div className="apt-kv" style={{ marginTop: 0 }}>
                <div><small>Sold</small><b style={{ color: 'var(--ok)' }}>{stats.sold ?? 0}</b></div>
                <div><small>Unsold</small><b style={{ color: 'var(--bad)' }}>{stats.unsold ?? 0}</b></div>
                <div><small>Still to come</small><b>{stats.available ?? 0}</b></div>
                <div><small>Top sale</small><b>{topSale ? formatCurrency(topSale.currentBid) : '-'}</b></div>
              </div>
              {topSale && <div className="apt-sub" style={{ marginTop: 8 }}>{topSale.player?.name} to {topSale.currentBidTeamName || topSale.currentBidTeam?.name}</div>}
            </div>
          </section>
        </div>

        <div className="apt-col">
          <section className="apt-card">
            <h2>
              Teams
              <span className="apt-sum">
                {onBlock ? (
                  <>
                    {tally('lead') > 0 && <span className="apt-pill lead">1 leading</span>}
                    <span className="apt-pill in">{tally('in')} in</span>
                    <span className="apt-pill out">{tally('out')} out</span>
                  </>
                ) : <span className="apt-pill idle">{teams.length} teams</span>}
              </span>
            </h2>
            {rows.length === 0 && <div className="apt-empty">No teams yet.</div>}
            {rows.map(({ t, st, count, lastBid }) => {
              const squad = t.maxPlayers ? `${t.players?.length ?? 0} of ${t.maxPlayers} players` : `${t.players?.length ?? 0} players`;
              const isOut = st.k === 'out';
              const pwr = power.get(String(t._id));
              return (
                <div key={t._id} className={`apt-team ${st.k}`}>
                  <div className="apt-logo" style={{ background: t.color || '#172038' }}>{t.logo ? <img src={t.logo} alt="" /> : t.shortName}</div>
                  <div className="apt-tname">
                    <b className={dv(t.name).trim()}>{t.name}</b>
                    <small>
                      {onBlock ? `${st.why}. ` : ''}
                      {onBlock && count > 0 ? `${count} bid${count === 1 ? '' : 's'}, last ${formatCurrency(lastBid)}. ` : ''}
                      {squad}, purse {formatCurrency(t.remainingBudget)}
                    </small>
                  </div>
                  <div className="apt-purse"><b>{formatCurrency(pwr && pwr.maxBid != null ? pwr.maxBid : t.remainingBudget)}</b><small>{pwr && pwr.maxBid != null ? 'highest bid allowed' : 'purse left'}</small></div>
                  <div className="apt-tact">
                    <span className={`apt-st ${st.k}`}>{st.label}</span>
                    {onBlock && !st.auto && (
                      <button className="apt-tog" disabled={busyTeam === String(t._id)} onClick={() => toggleOut(t, !isOut)}>
                        {isOut ? 'Mark in' : 'Mark out'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </>
  );
}