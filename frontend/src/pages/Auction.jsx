import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency, newRequestId, ROLE_COLORS } from '../utils/api';
import AnnounceBar from '../components/AnnounceBar';
import Icon from '../components/Icon';
import '../styles/auction.css';

const initials = (name = '') => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const r2 = (x) => Math.round(x * 100) / 100;
const CATEGORIES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];
const SHORT = { Batsman: 'Bat', Bowler: 'Bowl', 'All-Rounder': 'AR' };

export default function Auction() {
  const [queueCat, setQueueCat] = useState('All');
  const { teams, currentAuction, setCurrentAuction, activeEvent, showToast, refreshTeams } = useApp();
  const [availablePlayers, setAvailablePlayers] = useState([]);
  const [stepIdx, setStepIdx] = useState(0);          // which increment chip is selected (stays selected)
  const [customMode, setCustomMode] = useState(false); // "Custom" chip: next team tap bids this exact amount
  const [customBid, setCustomBid] = useState('');
  const [tapped, setTapped] = useState('');           // team tile that just got tapped (visual feedback)
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [showQueue, setShowQueue] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [bidFlash, setBidFlash] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // { type, label, fn }
  const [announceAt, setAnnounceAt] = useState(0);
  // each team's real highest bid for the player on the block, worked out by the server with the same
  // calculator it uses to accept or reject a bid (so the screen and the server can never disagree)
  const [power, setPower] = useState({});              // teamId -> { maxBid, reserve, requiredAfter, ... }
  const [serverInc, setServerInc] = useState(0);       // the increment the server enforces

  const evId = activeEvent?._id;
  const minInc = activeEvent?.minBidIncrement || 10000;
  const increments = [minInc, minInc * 2, minInc * 5, minInc * 10, minInc * 20, minInc * 50].map(v => Math.round(v));

  /* ── local-first bidding ──────────────────────────────────────────────
     Every bid / undo changes the screen at once. The change is also put in a queue
     and sent to the server in the background (several at a time when you click fast),
     so the buttons never wait for the network.
     Each batch carries a requestId and the number of bids the server should already have.
     A network hiccup is retried with the SAME requestId, so the server can never apply it twice. */
  const sessionRef = useRef(currentAuction);   // the session as shown on screen
  const versionRef = useRef(0);                // goes up on every local change
  const queueRef = useRef([]);                 // operations waiting for the server
  const inflightRef = useRef(0);               // how many of them are being sent right now
  const pumpRef = useRef(null);
  const failRef = useRef(0);
  const keyRef = useRef(null);                 // always points at the latest keyboard handler
  const serverBidsRef = useRef(0);             // how many bids the server has stored for the session on screen
  const [pending, setPending] = useState(0);

  useEffect(() => { if (currentAuction !== sessionRef.current) sessionRef.current = currentAuction; }, [currentAuction]);

  useEffect(() => {
    const warn = (e) => { if (queueRef.current.length) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  useEffect(() => {
    loadAll();
    const iv = setInterval(syncNow, 4000);
    return () => clearInterval(iv);
  }, [evId]);

  // keyboard shortcuts (laptop): 1-9,0 = team, ←/→ = step, U = undo, P = pause, S = sold, Enter = confirm, Esc = close
  useEffect(() => {
    const onKey = (e) => keyRef.current?.(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commit = (next) => {
    sessionRef.current = next;
    versionRef.current += 1;
    setCurrentAuction(next);
  };

  const loadPower = async (sessionId) => {
    try {
      const r = await api.getBidPower({ ...(evId ? { auctionEvent: evId } : {}), ...(sessionId ? { sessionId } : {}) });
      const m = {};
      (r.teams || []).forEach(t => { m[t.teamId] = t; });
      setPower(m);
      setServerInc(r.minBidIncrement || 0);
    } catch (e) { showToast(e.message, 'error'); }
  };

  const loadAll = async () => {
    const params = evId ? { auctionEvent: evId } : {};
    try {
      const [ap, session] = await Promise.all([
        api.getPlayers({ ...params, status: 'Available' }),
        api.getCurrentAuction(params),
      ]);
      setAvailablePlayers(ap.filter(p => p.inAuction !== false));
      sessionRef.current = session;
      serverBidsRef.current = session?.bids?.length || 0;
      setCurrentAuction(session);
      await refreshTeams(params);
      if (session) await loadPower(session._id); else setPower({});
    } catch (e) { showToast(e.message, 'error'); }
  };

  // quiet check against the server; it never overwrites newer local changes
  const syncNow = async () => {
    if (queueRef.current.length || pumpRef.current) return;
    const v = versionRef.current;
    try {
      const session = await api.getCurrentAuction(evId ? { auctionEvent: evId } : {});
      if (queueRef.current.length || pumpRef.current || v !== versionRef.current) return;
      const changedSession = session?._id && session._id !== sessionRef.current?._id;
      sessionRef.current = session;
      serverBidsRef.current = session?.bids?.length || 0;
      setCurrentAuction(session);
      if (changedSession) { setPower({}); loadPower(session._id); }  // a player was started from somewhere else
    } catch (e) { }
  };

  // one batch to the server. Network errors and 5xx are retried with the same requestId;
  // DUPLICATE_REQUEST means an earlier try already went through.
  const sendBatch = async (batch) => {
    const requestId = newRequestId();
    for (let attempt = 0; ; attempt++) {
      try {
        await api.placeBids(
          batch[0].sessionId,
          batch.map(({ type, teamId, amount }) => ({ type, teamId, amount })),
          { requestId, expectedBids: serverBidsRef.current },
        );
        return;
      } catch (e) {
        if (e.code === 'DUPLICATE_REQUEST') return;
        const transient = e.status === undefined || e.status >= 500;
        if (transient && attempt < 3) { await sleep(600 * (attempt + 1)); continue; }
        throw e;
      }
    }
  };

  const pump = () => {
    if (pumpRef.current) return pumpRef.current;
    const run = (async () => {
      while (queueRef.current.length) {
        const batch = queueRef.current.slice(0, 25);
        inflightRef.current = batch.length;
        try {
          await sendBatch(batch);
          serverBidsRef.current += batch.reduce((n, o) => n + (o.type === 'undo' ? -1 : 1), 0);
          queueRef.current.splice(0, batch.length);
          inflightRef.current = 0;
          setPending(queueRef.current.length);
        } catch (e) {
          // the rest of the queue depended on this one: drop it and show what the server has
          queueRef.current = [];
          inflightRef.current = 0;
          failRef.current += 1;
          setPending(0);
          showToast(`${e.message}. Showing the bids saved on the server`, 'error');
          break;
        }
      }
    })();
    pumpRef.current = run.finally(() => {
      pumpRef.current = null;
      if (queueRef.current.length) pump(); else syncNow();
    });
    return pumpRef.current;
  };

  const flush = async () => { while (pumpRef.current) await pumpRef.current; };

  const enqueue = (op) => {
    queueRef.current.push({ ...op, sessionId: sessionRef.current._id });
    setPending(queueRef.current.length);
    pump();
  };

  const withLoad = async (fn) => { setLoading(true); try { await fn(); } finally { setLoading(false); } };

  const handleStart = async (playerId) => {
    if (sessionRef.current) return showToast('Close current auction first', 'error');
    await withLoad(async () => {
      try {
        const session = await api.startAuction(playerId, evId);
        commit(session);
        serverBidsRef.current = 0;
        setPower({});
        loadPower(session._id);
        setAnnounceAt(Date.now());
        setAvailablePlayers(ap => ap.filter(p => p._id !== playerId));
        setShowQueue(false);
        showToast(`Auction started for ${session.player.name}`);
      } catch (e) { showToast(e.message, 'error'); }
    });
  };

  /* ── per-team numbers, used by both the tiles and the bid itself ── */
  const customAmt = customMode ? Number(customBid) || 0 : 0;

  // FIX: the first bid is the base price itself (the server allows this).
  // Only after someone has bid does the selected step get added on top of the current bid.
  const stepAmount = (cur) =>
    cur?.currentBidTeam ? r2(cur.currentBid + increments[stepIdx]) : (cur?.currentBid ?? 0);

  const bidAmount = customAmt || stepAmount(currentAuction);
  const leadId = currentAuction?.currentBidTeam?._id;
  const isPaused = currentAuction?.status === 'Paused';
  const hasBid = !!currentAuction?.currentBidTeam;

  // lowest amount the server accepts as the next bid (same rule as the server)
  const minNextBid = (cur) => (cur?.currentBidTeam ? r2(cur.currentBid + (serverInc || 0.01)) : (cur?.currentBid ?? 0));

  const teamInfo = (t) => {
    const p = power[t._id];
    const slots = t.maxPlayers - t.players.length;           // free places up to the maximum squad
    const maxBid = p ? p.maxBid : 0;                         // purse minus what is held back for the minimum squad
    const reserve = p ? p.reserve : 0;
    const requiredAfter = p ? p.requiredAfter : 0;
    if (t._id === leadId) return { ok: false, label: 'Leading', maxBid, reserve, requiredAfter, slots, ready: !!p };
    if (slots <= 0) return { ok: false, label: 'Squad full', maxBid, reserve, requiredAfter, slots, ready: !!p };
    if (!p) return { ok: false, label: '…', maxBid, reserve, requiredAfter, slots, ready: false };   // limits still loading
    if (p.blocked === 'CATEGORY_FULL') return { ok: false, label: `${SHORT[p.playerRole]} full`, maxBid, reserve, requiredAfter, slots, ready: true };
    if (bidAmount > maxBid) return { ok: false, label: 'Low funds', maxBid, reserve, requiredAfter, slots, ready: true };
    return { ok: true, label: formatCurrency(bidAmount), maxBid, reserve, requiredAfter, slots, ready: true };
  };

  // one tap on a team = bid. Returns true if the bid was placed.
  const bidFor = (team) => {
    const cur = sessionRef.current;
    if (!cur || !team) return false;
    if (cur.status === 'Paused') { showToast('Auction is paused', 'error'); return false; }
    const amount = customAmt || stepAmount(cur);
    const { maxBid, reserve, requiredAfter, slots, ready } = teamInfo(team);
    if (slots <= 0) { showToast(`${team.name} already has a full squad`, 'error'); return false; }
    const p = power[team._id];
    if (p?.blocked === 'CATEGORY_FULL') {
      showToast(`${team.shortName} already has the maximum ${p.playerRole} players`, 'error');
      return false;
    }
    if (team._id === cur.currentBidTeam?._id) { showToast(`${team.shortName} already holds the highest bid`, 'error'); return false; }
    if (!ready) { showToast('Loading team limits, try again in a moment', 'error'); return false; }
    if (amount > maxBid) {
      showToast(
        reserve > 0
          ? `${team.shortName} max bid: ${formatCurrency(maxBid)}. ${formatCurrency(reserve)} is kept for the ${requiredAfter} cheapest player${requiredAfter === 1 ? '' : 's'} still needed to reach the minimum squad.`
          : `${team.shortName} max bid: ${formatCurrency(maxBid)}.`,
        'error');
      return false;
    }
    const floor = minNextBid(cur);
    if (amount < floor) { showToast(`Bid must be at least ${formatCurrency(floor)}`, 'error'); return false; }
    commit({
      ...cur,
      currentBid: amount,
      currentBidTeam: { _id: team._id, name: team.name, shortName: team.shortName, color: team.color, logo: team.logo },
      currentBidTeamName: team.name,
      bids: [...cur.bids, { team: team._id, teamName: team.name, amount }],
    });
    enqueue({ type: 'bid', teamId: team._id, amount });
    // feedback without a toast, so rapid bidding is never slowed or covered
    navigator.vibrate?.(12);
    setBidFlash(true); setTimeout(() => setBidFlash(false), 400);
    setTapped(team._id); setTimeout(() => setTapped(''), 220);
    if (customMode) { setCustomBid(''); setCustomMode(false); }
    return true;
  };

  const handleUndo = () => {
    const cur = sessionRef.current;
    if (!cur || cur.bids.length === 0) return;
    const newBids = cur.bids.slice(0, -1);
    const lastBid = newBids[newBids.length - 1];
    const lastTeam = lastBid ? teams.find(t => t._id === lastBid.team) : null;
    commit({
      ...cur,
      bids: newBids,
      currentBid: lastBid?.amount ?? cur.basePrice,
      currentBidTeam: lastBid ? { _id: lastBid.team, name: lastBid.teamName, shortName: lastTeam?.shortName, color: lastTeam?.color, logo: lastTeam?.logo } : null,
      currentBidTeamName: lastBid?.teamName ?? null,
    });
    const q = queueRef.current;
    if (q.length > inflightRef.current && q[q.length - 1].type === 'bid') {
      q.pop();                       // that bid was never sent: just cancel it
      setPending(q.length);
    } else {
      enqueue({ type: 'undo' });
    }
    navigator.vibrate?.(8);
  };

  // rid: one id per confirm sheet, so tapping Confirm twice (or retrying after a bad connection)
  // can only ever record the sale once
  const handleSold = async (rid) => {
    setLoading(true);
    try {
      const f0 = failRef.current;
      await flush();                 // make sure the server has every bid first
      if (failRef.current !== f0) {
        setConfirmAction(null);
        showToast('Bids were re-synced with the server. Check the current bid and confirm again', 'error');
        return;
      }
      const cur = sessionRef.current;
      let already = false;
      try { await api.markSold(cur._id, rid); }
      catch (e) { if (e.code === 'DUPLICATE_REQUEST') already = true; else throw e; }
      showToast(already ? `${cur.player?.name} was already recorded as sold` : `SOLD! ${cur.player?.name} → ${cur.currentBidTeamName}`);
      commit(null); setConfirmAction(null); setCustomMode(false); setCustomBid('');
      loadAll();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const handleUnsold = async (rid) => {
    setLoading(true);
    try {
      await flush();
      const cur = sessionRef.current;
      let already = false;
      try { await api.markUnsold(cur._id, rid); }
      catch (e) { if (e.code === 'DUPLICATE_REQUEST') already = true; else throw e; }
      showToast(already ? `${cur.player?.name} was already marked unsold` : `${cur.player?.name} marked unsold`);
      commit(null); setConfirmAction(null);
      loadAll();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const handlePause = async () => {
    try {
      await flush();
      const cur = sessionRef.current;
      const session = await api.pauseAuction(cur._id);
      commit({ ...cur, status: session.status });
      showToast(session.status === 'Paused' ? 'Auction paused' : 'Auction resumed');
    } catch (e) { showToast(e.message, 'error'); }
  };

  const askSold = () => {
    if (!hasBid) return;
    const rid = newRequestId();
    setConfirmAction({ type: 'sold', label: 'Confirm sale', fn: () => handleSold(rid) });
  };
  const askUnsold = () => {
    const rid = newRequestId();
    setConfirmAction({ type: 'unsold', label: 'Mark as unsold?', fn: () => handleUnsold(rid) });
  };

  // latest-closure keyboard handler (see the effect above)
  keyRef.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (confirmAction) {
      if (e.key === 'Enter' && !loading) { e.preventDefault(); confirmAction.fn(); }
      else if (e.key === 'Escape') setConfirmAction(null);
      return;
    }
    if (showQueue || showHistory) { if (e.key === 'Escape') { setShowQueue(false); setShowHistory(false); } return; }
    if (!sessionRef.current) return;
    const k = e.key.toLowerCase();
    if (/^[0-9]$/.test(k)) { const i = k === '0' ? 9 : Number(k) - 1; if (teams[i]) { e.preventDefault(); bidFor(teams[i]); } }
    else if (e.key === 'ArrowRight') { setCustomMode(false); setStepIdx(i => Math.min(increments.length - 1, i + 1)); }
    else if (e.key === 'ArrowLeft') { setCustomMode(false); setStepIdx(i => Math.max(0, i - 1)); }
    else if (k === 'u' || e.key === 'Backspace') handleUndo();
    else if (k === 'p') handlePause();
    else if (k === 's') askSold();
  };

  const roleColor = currentAuction?.player ? (ROLE_COLORS[currentAuction.player.role] || '#f59e0b') : '#f59e0b';
  const countIn = (cat) => availablePlayers.filter(p => p.role === cat).length;

  //new line 
  const filteredAvailable = availablePlayers
    .filter(p => (queueCat === 'All' || p.role === queueCat) && (!search || p.name.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => CATEGORIES.indexOf(a.role) - CATEGORIES.indexOf(b.role));
  const categoryTabs = (onPick) => (
    <div className="a-steps" role="group" aria-label="Player category">
      {['All', ...CATEGORIES].map(cat => (
        <button key={cat} className={`a-step${queueCat === cat ? ' on' : ''}`} onClick={() => onPick(cat)}>
          {cat} {cat === 'All' ? availablePlayers.length : countIn(cat)}
        </button>
      ))}
    </div>
  );

  // rendered inline (not as a nested component) so it never remounts while you click
  const confirmSheet = confirmAction && (() => {
    const c = confirmAction.type === 'sold'
      ? { bg: 'linear-gradient(180deg,#34d399,#16a34a)', fg: '#04210f' }
      : { bg: '#e11d48', fg: '#fff' };
    return (
      <div className="a-confirm open" role="dialog" aria-modal="true">
        <div className="a-confirm-bg" onClick={() => setConfirmAction(null)} />
        <div className="a-confirm-panel">
          <div className="a-confirm-title">
            <Icon name={confirmAction.type === 'sold' ? 'gavel' : 'alert'} size={20} style={{ color: confirmAction.type === 'sold' ? 'var(--green)' : '#fb7185' }} />
            {confirmAction.label}
          </div>
          <div className="a-confirm-sub">
            {confirmAction.type === 'sold'
              ? `${currentAuction?.player?.name} → ${currentAuction?.currentBidTeamName} for ${formatCurrency(currentAuction?.currentBid)}`
              : `${currentAuction?.player?.name} will be marked as unsold`}
          </div>
          <div className="a-confirm-btns">
            <button className="a-confirm-no" onClick={() => setConfirmAction(null)}>Cancel</button>
            <button className="a-confirm-yes" style={{ background: c.bg, color: c.fg }} disabled={loading} onClick={confirmAction.fn} autoFocus>
              {loading ? 'Processing…' : 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    );
  })();

  const recentBids = [...(currentAuction?.bids || [])].reverse();

  return (
    <div className="a-root">
      {/* Top bar */}
      <div className="a-topbar">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="a-topbar-title"><Icon name="ball" size={22} /> {activeEvent?.name || 'Live Auction'}</div>
          {currentAuction && (
            <div className="a-topbar-sub">
              <span className={`a-pill ${isPaused ? 'paused' : 'live'}`}>
                {isPaused ? <Icon name="pause" size={10} /> : <span className="a-live-dot" />}
                {isPaused ? 'Paused' : 'Live'}
              </span>
              {availablePlayers.length} players left
              {pending > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent2)' }}><Icon name="sync" size={12} className="a-spin" /> Saving {pending}</span>}
            </div>
          )}
        </div>
        <button className="a-queue-btn" onClick={() => setShowQueue(true)}>
          <Icon name="list" size={16} /> Queue
          {availablePlayers.length > 0 && <span className="a-count">{availablePlayers.length}</span>}
        </button>
      </div>

      {categoryTabs(cat => { setQueueCat(cat); setShowQueue(true); })}
      <AnnounceBar startedAt={announceAt} active={!!currentAuction} />

      {currentAuction ? (
        <>
          <div className="a-scroll">
            <div className="a-main">
              {/* LEFT (sticky on phones): player + current bid */}
              <div className="a-col a-col-left">
                <div className="a-card a-card-body">
                  <div className="a-badge" style={{ background: `${roleColor}1f`, color: roleColor, border: `1px solid ${roleColor}40` }}>
                    {currentAuction.player?.role}
                  </div>
                  <div className="a-player-top">
                    {currentAuction.player?.imageUrl
                      ? <img src={currentAuction.player.imageUrl} alt="" className="a-avatar" style={{ borderColor: roleColor }} />
                      : <div className="a-avatar-fb" style={{ background: `${roleColor}1f`, color: roleColor, borderColor: roleColor }}>{initials(currentAuction.player?.name)}</div>}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="a-player-name">{currentAuction.player?.name}</div>
                      <div className="a-player-meta">
                        {[currentAuction.player?.role, currentAuction.player?.nationality, currentAuction.player?.age && `Age ${currentAuction.player.age}`].filter(Boolean).join(' · ')}
                      </div>
                      {currentAuction.player?.stats && (
                        <div className="a-stats">
                          {currentAuction.player.stats.runs > 0 && <span className="a-stat" style={{ color: '#38bdf8' }}><Icon name="bat" size={13} />{currentAuction.player.stats.runs} runs</span>}
                          {currentAuction.player.stats.average > 0 && <span className="a-stat" style={{ color: '#fbbf24' }}>Avg {currentAuction.player.stats.average}</span>}
                          {currentAuction.player.stats.wickets > 0 && <span className="a-stat" style={{ color: '#fb7185' }}><Icon name="target" size={13} />{currentAuction.player.stats.wickets} wkts</span>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="a-card a-bid">
                  <div style={{ minWidth: 0 }}>
                    <div className="a-bid-label">Current bid</div>
                    <div className={`a-bid-amount${bidFlash ? ' flash' : ''}`} style={{ color: hasBid ? 'var(--green)' : 'var(--text3)' }}>
                      {formatCurrency(currentAuction.currentBid)}
                    </div>
                    <div className="a-bid-team" style={{ color: hasBid ? 'var(--accent2)' : 'var(--text3)' }}>
                      {hasBid ? (
                        <>
                          {currentAuction.currentBidTeam?.logo
                            ? <img src={currentAuction.currentBidTeam.logo} alt="" style={{ width: 18, height: 18, borderRadius: 4, objectFit: 'cover' }} />
                            : <span style={{ width: 9, height: 9, borderRadius: '50%', background: currentAuction.currentBidTeam?.color, display: 'inline-block' }} />}
                          {currentAuction.currentBidTeamName}
                        </>
                      ) : 'Awaiting bids'}
                    </div>
                  </div>
                  <div className="a-bid-right">
                    <div>{currentAuction.bids.length} bid{currentAuction.bids.length !== 1 ? 's' : ''}</div>
                    <div style={{ marginTop: 2 }}>Base {formatCurrency(currentAuction.basePrice)}</div>
                    {currentAuction.bids.length > 0 && (
                      <button className="btn btn-secondary btn-sm" style={{ marginTop: 6 }} onClick={() => setShowHistory(true)}>
                        <Icon name="history" size={14} /> History
                      </button>
                    )}
                  </div>
                </div>

                {/* laptop: live feed of who bid how much */}
                {recentBids.length > 0 && (
                  <div className="a-feed">
                    <div className="a-section-label"><span>Recent bids</span></div>
                    {recentBids.slice(0, 6).map((b, i) => (
                      <div key={recentBids.length - i} className="a-hist-row" style={{ background: i === 0 ? 'var(--green-soft)' : undefined }}>
                        <span style={{ color: i === 0 ? 'var(--green)' : 'var(--text2)', fontWeight: i === 0 ? 700 : 500 }}>{b.teamName}</span>
                        <span style={{ fontWeight: 700, color: i === 0 ? 'var(--green)' : 'var(--text)' }}>{formatCurrency(b.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* RIGHT: tap a team to bid */}
              <div className="a-col a-col-right">
                <div className="a-card">
                  <div className="a-section-label">
                    <span>{isPaused ? 'Paused. Resume to bid' : 'Tap a team to bid'}</span>
                    {!isPaused && (
                      <span style={{ color: 'var(--accent2)' }}>
                        {customAmt
                          ? formatCurrency(customAmt)
                          : hasBid
                            ? `+${formatCurrency(increments[stepIdx])}`
                            : `Base ${formatCurrency(currentAuction.currentBid)}`}
                      </span>
                    )}
                  </div>
                  <div className="a-teams">
                    {teams.map((t, idx) => {
                      const info = teamInfo(t);
                      const isLead = t._id === leadId;
                      return (
                        <button key={t._id} className={`a-team${isLead ? ' lead' : ''}${tapped === t._id ? ' pop' : ''}`}
                          disabled={isPaused || !info.ok} onClick={() => bidFor(t)}
                          aria-label={`${t.name}: ${info.ok ? `bid ${info.label}` : info.label}`}>
                          {idx < 10 && <span className="a-team-key">{idx === 9 ? 0 : idx + 1}</span>}
                          <div className="a-team-top">
                            {t.logo ? <img src={t.logo} alt="" className="a-team-logo" /> : <span className="a-team-dot" style={{ background: t.color }} />}
                            <span className="a-team-name">{t.shortName}</span>
                          </div>
                          <div className="a-team-bid">{isLead ? <><Icon name="check" size={12} stroke={3} /> Leading</> : info.ok ? `+ ${info.label}` : info.label}</div>
                          <div className="a-team-budget">{formatCurrency(t.remainingBudget)} left</div>
                          {power[t._id]?.caps && (
                            <div className="a-team-budget">
                              {Object.entries(power[t._id].caps)
                                .map(([role, max]) => `${SHORT[role]} ${power[t._id].counts[role] || 0}/${max}`).join('  ')}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom dock: step chips + actions (thumb reach on phones) */}
          <div className="a-dock">
            {customMode && (
              <div className="a-custom-row">
                <input type="number" inputMode="numeric" autoFocus placeholder={`Exact amount (at least ${formatCurrency(minNextBid(currentAuction))}), then tap a team`}
                  value={customBid} onChange={e => setCustomBid(e.target.value)} />
              </div>
            )}
            <div className="a-steps" role="group" aria-label="Bid step">
              <span className="a-steps-label">Step</span>
              {increments.map((inc, i) => (
                <button key={inc} className={`a-step${!customMode && stepIdx === i ? ' on' : ''}`} onClick={() => { setCustomMode(false); setStepIdx(i); }}>
                  +{formatCurrency(inc)}
                </button>
              ))}
              <button className={`a-step${customMode ? ' on' : ''}`} onClick={() => setCustomMode(m => !m)}>Custom</button>
            </div>
            <div className="a-controls">
              <button className="a-ctrl undo" disabled={currentAuction.bids.length === 0} onClick={handleUndo} aria-label="Undo last bid">
                <Icon name="undo" size={18} /><span className="a-ctrl-label">Undo</span><kbd>U</kbd>
              </button>
              <button className="a-ctrl pause" disabled={loading} onClick={handlePause} aria-label={isPaused ? 'Resume' : 'Pause'}>
                <Icon name={isPaused ? 'play' : 'pause'} size={18} /><span className="a-ctrl-label">{isPaused ? 'Resume' : 'Pause'}</span><kbd>P</kbd>
              </button>
              <button className="a-ctrl unsold" disabled={loading} onClick={askUnsold} aria-label="Mark unsold">
                <Icon name="x" size={18} /><span className="a-ctrl-label">Unsold</span>
              </button>
              <button className="a-ctrl sold" disabled={!hasBid || loading} onClick={askSold}>
                <Icon name="gavel" size={19} /> Sold{hasBid ? ` · ${formatCurrency(currentAuction.currentBid)}` : ''} <kbd>S</kbd>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="a-empty">
          <div className="a-empty-icon"><Icon name="live" size={36} /></div>
          <div className="a-empty-title">No active auction</div>
          <div className="a-empty-sub">Pick a player from the queue to start bidding.</div>
          <button className="btn btn-primary" style={{ marginTop: 6 }} onClick={() => setShowQueue(true)}>
            <Icon name="list" size={16} /> Open player queue
          </button>
        </div>
      )}

      {/* Bid history */}
      <div className={`a-sheet${showHistory ? ' open' : ''}`}>
        <div className="a-sheet-bg" onClick={() => setShowHistory(false)} />
        <div className="a-sheet-panel">
          <div className="a-handle" />
          <div className="a-sheet-title">
            <span>Bid history</span>
            <span style={{ fontSize: '.78rem', color: 'var(--text3)', fontWeight: 500 }}>{currentAuction?.bids?.length || 0} bids</span>
          </div>
          <div className="a-sheet-body">
            {recentBids.map((b, i) => (
              <div key={recentBids.length - i} className="a-hist-row" style={{ background: i === 0 ? 'var(--green-soft)' : undefined }}>
                <span style={{ color: i === 0 ? 'var(--green)' : 'var(--text2)', fontWeight: i === 0 ? 700 : 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {i === 0 && <Icon name="award" size={15} />}{b.teamName}
                </span>
                <span style={{ fontWeight: 700, color: i === 0 ? 'var(--green)' : 'var(--text)' }}>{formatCurrency(b.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Player queue */}
      <div className={`a-drawer${showQueue ? ' open' : ''}`}>
        <div className="a-drawer-bg" onClick={() => setShowQueue(false)} />
        <div className="a-drawer-panel">
          <div className="a-handle" />
          <div className="a-drawer-header">
            <span>Player queue</span>
            <span style={{ fontSize: '.74rem', color: 'var(--text2)', background: 'var(--bg3)', padding: '3px 11px', borderRadius: 999, border: '1px solid var(--border)', fontWeight: 600 }}>
              {availablePlayers.length} left
            </span>
          </div>
          <div className="a-drawer-search">
            <Icon name="search" size={16} />
            <input placeholder="Search players" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          {categoryTabs(setQueueCat)}
          <div className="a-plist">
            {filteredAvailable.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text3)' }}>
                <Icon name="checkCircle" size={34} style={{ color: 'var(--green)', marginBottom: 8 }} />
                <div style={{ fontSize: '.88rem' }}>{search || queueCat !== 'All' ? 'No players match' : 'All players auctioned'}</div>
              </div>
            ) : filteredAvailable.map(p => {
              const rc = ROLE_COLORS[p.role] || '#64748b';
              const isActive = currentAuction?.player?._id === p._id;
              return (
                <div key={p._id} className={`a-prow${isActive ? ' active' : ''}`}>
                  {p.imageUrl
                    ? <img src={p.imageUrl} alt={p.name} className="a-prow-av" />
                    : <div className="a-prow-av-fb" style={{ background: `${rc}1f`, color: rc }}>{initials(p.name)}</div>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="a-prow-name">{p.name}</div>
                    <div className="a-prow-meta">{p.role} · {formatCurrency(p.basePrice)}</div>
                  </div>
                  {isActive
                    ? <span className="a-pill live"><span className="a-live-dot" /> Live</span>
                    : <button className="a-start" disabled={!!currentAuction || loading} onClick={() => handleStart(p._id)}><Icon name="play" size={12} /> Start</button>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {confirmSheet}
    </div>
  );
}