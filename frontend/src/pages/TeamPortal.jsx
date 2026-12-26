import { useEffect, useRef, useState } from 'react';
import { api, formatCurrency } from '../utils/api';
import Icon from '../components/Icon';
import useAuctionSocket from '../utils/useAuctionSocket';
import useManifest from '../utils/useManifest';
import InstallPrompt from '../components/InstallPrompt';
import '../styles/teamportal.css';

const KEY = 'team_token';
const dv = t => (/[\u0900-\u097F]/.test(t || '') ? ' dv' : '');
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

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
  const dataRef = useRef(null);
  const soon = useRef(null);
  dataRef.current = data;

  useEffect(() => { document.title = 'Team portal'; }, []);
  useManifest('/manifest-team.json');          // installing from here makes an app that opens the team portal

  const logoutLocal = (msg = '') => {
    localStorage.removeItem(KEY);
    setToken(''); setData(null); setErr(msg);
  };

  const load = async () => {
    try { setData(await api.teamMe()); setErr(''); }
    catch (e) { if (e.status === 401) logoutLocal(e.message); }
  };

  const refetchSoon = () => { clearTimeout(soon.current); soon.current = setTimeout(load, 250); };

  // live changes arrive by socket. A new bid is applied straight to the screen (no database read at all);
  // anything bigger (sold, a new player, purse changes) fetches once.
  const onEvent = (ev) => {
    const d = dataRef.current;
    if (ev.type === 'bid' || ev.type === 'pause') {
      if (!d?.live || d.live.sessionId !== ev.sessionId) return refetchSoon();
      setData(cur => {
        if (!cur?.live || cur.live.sessionId !== ev.sessionId) return cur;
        const l = { ...cur.live };
        if (ev.type === 'bid') {
          l.currentBid = ev.currentBid; l.bids = ev.bidsCount; l.leadingTeam = ev.currentBidTeam?.name || null;
          l.youLead = !!ev.currentBidTeam && ev.currentBidTeam._id === String(cur.team._id);
          if (ev.nextBid != null) l.nextBid = ev.nextBid;
        } else l.status = ev.status;
        l.canBid = l.status === 'Active' && !l.youLead && cur.squad.needed > 0 && cur.bidPower.maxBid >= l.nextBid;
        return { ...cur, live: l };
      });
      return undefined;
    }
    return refetchSoon();
  };
  const connected = useAuctionSocket({ join: token ? { team: token } : null, onEvent });

  // with the socket connected the screen only double-checks every 30 seconds; without it, every 4 seconds as before
  useEffect(() => {
    if (!token) return undefined;
    load();
    timer.current = setInterval(load, connected ? 30000 : 4000);
    return () => clearInterval(timer.current);
  }, [token, connected]); // eslint-disable-line
  useEffect(() => () => clearTimeout(soon.current), []);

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
        <div className="tp-login">
          <form className="tp-login-card" onSubmit={login}>
            <div className="tp-login-mark"><Icon name="ball" size={32} stroke={2.1} /></div>
            <h1>Team portal</h1>
            <p>{token ? 'Loading your team…' : 'Enter the code your organiser gave your team'}</p>
            {!token && (
              <>
                <input className="tp-code" value={code} onChange={e => setCode(e.target.value)} placeholder="CODE" maxLength={10} autoFocus autoCapitalize="characters" autoComplete="off" spellCheck="false" aria-label="Team code" />
                <button className="tp-btn" disabled={busy || !code.trim()}>
                  <Icon name={busy ? 'sync' : 'key'} size={18} className={busy ? 'a-spin' : ''} /> {busy ? 'Checking…' : 'Enter'}
                </button>
              </>
            )}
            {err && <div className="tp-err"><Icon name="alert" size={16} style={{ marginTop: 2 }} /><span>{err}</span></div>}
          </form>
        </div>
        <InstallPrompt name="Team portal" />
      </div>
    );
  }

  const { team, event, purse, squad, bidPower: bp, live, upcoming } = data;
  const spentPct = purse.budget ? Math.min(100, Math.round((purse.spent / purse.budget) * 100)) : 0;
  const filled = squad.max ? Math.min(100, Math.round((squad.have / squad.max) * 100)) : 0;
  const list = upcoming.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const full = squad.needed === 0;                       // at maxPlayers: no more bids
  const minReached = (squad.requiredMore ?? 0) === 0;    // at or above minPlayers: no purse is held back
  const paused = live?.status === 'Paused';

  return (
    <div className="tp" style={{ '--tc': team.color || '#1e5bd8' }}>
      <div className="tp-wrap">
        <div className="tp-headbar">
          <header className="tp-head">
            {team.logo ? <img src={team.logo} alt="" /> : <div className="tp-mono">{initials(team.shortName || team.name)}</div>}
            <div className="tp-head-t">
              <b className={dv(team.name).trim()}>{team.name}</b>
              <span>{event?.name}{event?.season ? `, season ${event.season}` : ''}</span>
            </div>
            <button className="tp-out" onClick={logout} aria-label="Log out"><Icon name="logout" size={16} /><span>Log out</span></button>
          </header>
        </div>

        {/* live first: it is what a bidding team watches */}
        <section className={`tp-card tp-livecard${paused ? ' paused' : ''}`}>
          <div className="tp-h">
            <h2><Icon name="live" size={20} /> On the block now</h2>
            {live && (paused
              ? <span className="tp-tag gold"><Icon name="pause" size={11} /> Paused</span>
              : <span className="tp-tag bad"><span className="tp-dot" /> Live</span>)}
          </div>
          {live ? (
            <div className="tp-live">
              <div className="tp-live-ph">{live.player.imageUrl ? <img src={live.player.imageUrl} alt="" /> : initials(live.player.name)}</div>
              <div className="tp-live-m">
                <b className={dv(live.player.name).trim()}>{live.player.name}</b>
                <span className="meta">{[live.player.role, live.player.battingStyle].filter(Boolean).join(', ')} · base {formatCurrency(live.basePrice)}</span>
                <div className="tp-live-tags">
                  {paused ? <span className="tp-tag gold"><Icon name="pause" size={11} /> Auction paused</span>
                    : live.youLead ? <span className="tp-tag ok"><Icon name="check" size={12} stroke={3} /> You are leading</span>
                    : live.canBid ? <span className="tp-tag ok"><Icon name="check" size={12} stroke={3} /> You can still bid{live.nextBid != null ? `, next bid ${formatCurrency(live.nextBid)}` : ''}</span>
                    : <span className="tp-tag bad"><Icon name="alert" size={12} /> Above your highest bid</span>}
                  {live.leadingTeam && !live.youLead && <span className="tp-tag"><Icon name="shield" size={12} /> Leading: {live.leadingTeam}</span>}
                </div>
              </div>
              <div className="tp-live-bid">
                <div>
                  <span className="tp-k">Current bid</span>
                  <b>{formatCurrency(live.currentBid)}</b>
                </div>
                <span className="tp-s">{live.bids} bid{live.bids === 1 ? '' : 's'}</span>
              </div>
            </div>
          ) : <div className="tp-empty"><Icon name="gavel" size={28} />No player is on the block right now</div>}
        </section>

        {/* money and squad */}
        <section className="tp-grid">
          <div className="tp-card tp-hero">
            <div className="tp-k"><Icon name="target" size={15} /> Highest bid you can place now</div>
            <div className="tp-v">{full ? 'Squad full' : formatCurrency(bp.maxBid)}</div>
            <div className="tp-s">
              {full ? `Your squad has reached its maximum of ${squad.max}, no more bids are possible.`
                : minReached ? `You have reached your minimum squad of ${squad.min}, so no purse is held back.`
                : `Keeps enough purse to still reach your minimum squad (${bp.reservedSlots} more player${bp.reservedSlots === 1 ? '' : 's'}).`}
            </div>
          </div>
          <div className="tp-card">
            <div className="tp-k"><Icon name="wallet" size={15} /> Purse left</div>
            <div className="tp-v" style={{ color: 'var(--ok)' }}>{formatCurrency(purse.remaining)}</div>
            <div className="tp-bar"><i style={{ width: `${spentPct}%` }} /></div>
            <div className="tp-s">Spent {formatCurrency(purse.spent)} of {formatCurrency(purse.budget)}</div>
          </div>
          <div className="tp-card">
            <div className="tp-k"><Icon name="user" size={15} /> Squad</div>
            <div className="tp-v">{squad.have} / {squad.max}</div>
            <div className="tp-bar"><i style={{ width: `${filled}%` }} /></div>
            <div className="tp-s">
              {full ? 'Full'
                : minReached ? `Minimum ${squad.min} reached, up to ${squad.needed} more allowed`
                : `${squad.requiredMore} more needed (minimum ${squad.min})`}
            </div>
          </div>
        </section>

        {/* how it is worked out */}
        <section className="tp-card">
          <div className="tp-h"><h2><Icon name="chart" size={20} /> How your highest bid is worked out</h2></div>
          <div className="tp-calc">
            <div><span>Purse left</span><b>{formatCurrency(purse.remaining)}</b></div>
            <div>
              <span>{bp.reservedSlots > 0
                ? `Kept for the ${bp.reservedSlots} cheapest player${bp.reservedSlots === 1 ? '' : 's'} still needed to reach the minimum squad`
                : 'Kept for the minimum squad (nothing, you are there already or this player gets you there)'}</span>
              <b>− {formatCurrency(bp.reserve)}</b>
            </div>
            <div className="sum"><span>Highest bid you can place</span><b>{formatCurrency(full ? 0 : bp.maxBid)}</b></div>
          </div>
          {!full && !minReached && (
            <>
              <div className="tp-calc" style={{ marginTop: 14 }}>
                <div><span>Players you still need to reach the minimum</span><b>{squad.requiredMore}</b></div>
                <div><span>Cheapest way to get them (lowest base prices available)</span><b>{formatCurrency(bp.minToComplete)}</b></div>
                <div><span>Cash left over after that, for bidding wars</span><b style={{ color: bp.spareAfterMinimum < 0 ? 'var(--bad)' : 'var(--ok)' }}>{formatCurrency(bp.spareAfterMinimum)}</b></div>
                <div><span>Lowest / average base price still available</span><b>{formatCurrency(bp.cheapestBase)} / {formatCurrency(bp.averageBase)}</b></div>
              </div>
              {bp.notEnoughPlayers && <div className="tp-note"><Icon name="alert" size={14} />Only {bp.availableCount} players are left, fewer than the {squad.requiredMore} you need to reach the minimum.</div>}
              {bp.spareAfterMinimum < 0 && <div className="tp-note"><Icon name="alert" size={14} />Your purse is below the cheapest possible minimum squad. Talk to the organiser.</div>}
            </>
          )}
        </section>

        {/* squad */}
        <section className="tp-card">
          <div className="tp-h"><h2><Icon name="shield" size={20} /> My squad</h2><span className="tp-tag">{squad.have} player{squad.have === 1 ? '' : 's'}</span></div>
          {squad.players.length === 0 ? <div className="tp-empty"><Icon name="user" size={28} />No players bought yet</div> : (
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
            <h2><Icon name="list" size={20} /> Upcoming players <span className="tp-tag">{upcoming.length}</span></h2>
            <div className="tp-search-wrap">
              <Icon name="search" size={15} />
              <input className="tp-search" placeholder="Search players" value={q} onChange={e => setQ(e.target.value)} aria-label="Search upcoming players" />
            </div>
          </div>
          {list.length === 0 ? <div className="tp-empty"><Icon name={upcoming.length ? 'search' : 'checkCircle'} size={28} />{upcoming.length ? 'No player matches' : 'All players have been auctioned'}</div> : (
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
                    {full ? null : p.affordable
                      ? <span className="tp-tag ok"><Icon name="check" size={11} stroke={3} /> In reach</span>
                      : <span className="tp-tag bad"><Icon name="x" size={11} stroke={3} /> Above your max</span>}
                    {!q && i < 3 && <span className="tp-tag gold"><Icon name="trend" size={11} /> Next up</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="tp-note"><Icon name="info" size={14} />The organiser picks who comes next, so "Next up" shows the first players in the auction order.</div>
        </section>
      </div>
      <InstallPrompt name="Team portal" />
    </div>
  );
}
