import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency, ROLE_COLORS } from '../utils/api';
import AnnounceBar from '../components/AnnounceBar';
import Icon from '../components/Icon';
import '../styles/auction.css';

const initials = (name = '') => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

export default function Auction() {
  const { teams, currentAuction, setCurrentAuction, activeEvent, showToast, refreshTeams } = useApp();
  const [availablePlayers, setAvailablePlayers] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [customBid, setCustomBid] = useState('');
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [showQueue, setShowQueue] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [bidFlash, setBidFlash] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // { type, label, fn }
  const [announceAt, setAnnounceAt] = useState(0);

  const evId = activeEvent?._id;
  const minInc = activeEvent?.minBidIncrement || 10000;
  const increments = [minInc, minInc * 2, minInc * 5, minInc * 10, minInc * 20, minInc * 50].map(v => Math.round(v));

  /* ── local-first bidding ──────────────────────────────────────────────
     Every bid / undo changes the screen at once. The change is also put in a queue
     and sent to the server in the background (several at a time when you click fast),
     so the buttons never wait for the network. */
  const sessionRef = useRef(currentAuction);   // the session as shown on screen
  const versionRef = useRef(0);                // goes up on every local change
  const queueRef = useRef([]);                 // operations waiting for the server
  const inflightRef = useRef(0);               // how many of them are being sent right now
  const pumpRef = useRef(null);
  const failRef = useRef(0);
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

  const commit = (next) => {
    sessionRef.current = next;
    versionRef.current += 1;
    setCurrentAuction(next);
  };

  const loadAll = async () => {
    const params = evId ? { auctionEvent: evId } : {};
    try {
      const [ap, session] = await Promise.all([
        api.getPlayers({ ...params, status: 'Available' }),
        api.getCurrentAuction(params),
      ]);
      setAvailablePlayers(ap);
      sessionRef.current = session;
      setCurrentAuction(session);
      await refreshTeams(params);
    } catch (e) { showToast(e.message, 'error'); }
  };

  // quiet check against the server; it never overwrites newer local changes
  const syncNow = async () => {
    if (queueRef.current.length || pumpRef.current) return;
    const v = versionRef.current;
    try {
      const session = await api.getCurrentAuction(evId ? { auctionEvent: evId } : {});
      if (queueRef.current.length || pumpRef.current || v !== versionRef.current) return;
      sessionRef.current = session;
      setCurrentAuction(session);
    } catch (e) {}
  };

  const pump = () => {
    if (pumpRef.current) return pumpRef.current;
    const run = (async () => {
      while (queueRef.current.length) {
        const batch = queueRef.current.slice(0, 25);
        inflightRef.current = batch.length;
        try {
          await api.placeBids(batch[0].sessionId, batch.map(({ type, teamId, amount }) => ({ type, teamId, amount })));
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
        setAnnounceAt(Date.now());
        setAvailablePlayers(ap => ap.filter(p => p._id !== playerId));
        setShowQueue(false);
        showToast(`Auction started for ${session.player.name}`);
      } catch (e) { showToast(e.message, 'error'); }
    });
  };

  const handleBid = (amount) => {
    const cur = sessionRef.current;
    if (!cur || !selectedTeam) return showToast('Select a team first', 'error');
    const team = teams.find(t => t._id === selectedTeam);
    if (!team) return showToast('Team not found', 'error');
    const remainingSlots = team.maxPlayers - team.players.length;
    if (remainingSlots <= 0) { showToast(`${team.name} already has a full squad`, 'error'); return; }
    const minBasePrice = activeEvent?.defaultBasePrice || 0;
    const reservedBudget = (remainingSlots - 1) * minBasePrice;
    const effectiveMaxBid = team.remainingBudget - reservedBudget;
    if (amount > effectiveMaxBid) {
      showToast(`Max bid: ${formatCurrency(effectiveMaxBid)}. Reserve ${formatCurrency(reservedBudget)} for ${remainingSlots - 1} slots.`, 'error');
      return;
    }
    if (amount <= cur.currentBid) {
      showToast(`Bid must exceed ${formatCurrency(cur.currentBid)}`, 'error');
      return;
    }
    commit({
      ...cur,
      currentBid: amount,
      currentBidTeam: { _id: team._id, name: team.name, shortName: team.shortName, color: team.color, logo: team.logo },
      currentBidTeamName: team.name,
      bids: [...cur.bids, { team: team._id, teamName: team.name, amount }],
    });
    setBidFlash(true);
    setTimeout(() => setBidFlash(false), 500);
    enqueue({ type: 'bid', teamId: team._id, amount });
    showToast(`${team.shortName} bid ${formatCurrency(amount)}`);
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
    showToast('Bid undone');
  };

  const handleSold = async () => {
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
      await api.markSold(cur._id);
      showToast(`SOLD! ${cur.player?.name} → ${cur.currentBidTeamName}`);
      commit(null); setSelectedTeam(''); setConfirmAction(null);
      loadAll();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const handleUnsold = async () => {
    setLoading(true);
    try {
      await flush();
      const cur = sessionRef.current;
      await api.markUnsold(cur._id);
      showToast(`${cur.player?.name} marked unsold`);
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

  const roleColor = currentAuction?.player ? (ROLE_COLORS[currentAuction.player.role] || '#f59e0b') : '#f59e0b';
  const nextBase = currentAuction?.currentBid ?? 0;
  const filteredAvailable = availablePlayers.filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()));
  const selectedTeamData = teams.find(t => t._id === selectedTeam);
  const remainingSlots = selectedTeamData ? selectedTeamData.maxPlayers - selectedTeamData.players.length : 0;
  const reservedBudget = selectedTeamData ? Math.max(0, (remainingSlots - 1) * (activeEvent?.defaultBasePrice || 0)) : 0;
  const effectiveMaxBid = selectedTeamData ? selectedTeamData.remainingBudget - reservedBudget : Infinity;
  const isPaused = currentAuction?.status === 'Paused';
  const hasBid = !!currentAuction?.currentBidTeam;
  const budgetLow = effectiveMaxBid < nextBase + increments[0];
  const customOver = customBid && selectedTeamData && Number(customBid) > effectiveMaxBid;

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
            <button className="a-confirm-yes" style={{ background: c.bg, color: c.fg }} disabled={loading} onClick={confirmAction.fn}>
              {loading ? 'Processing…' : 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    );
  })();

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

      {/* 18-second stats announcement countdown */}
      <AnnounceBar startedAt={announceAt} active={!!currentAuction} />

      {currentAuction ? (
        <>
          <div className="a-scroll">
            <div className="a-main">
              {/* LEFT: who is on the block + current bid */}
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
                        {[currentAuction.player?.battingStyle, currentAuction.player?.nationality, currentAuction.player?.age && `Age ${currentAuction.player.age}`].filter(Boolean).join(' · ')}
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
                      <button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => setShowHistory(true)}>
                        <Icon name="history" size={14} /> History
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT: pick a team, then bid */}
              <div className="a-col a-col-right">
                <div className="a-card">
                  <div className="a-section-label">
                    <span>Select team</span>
                    {isPaused && <span style={{ color: 'var(--accent2)' }}>Paused. Resume to bid</span>}
                  </div>
                  <div className="a-teams">
                    {teams.map(t => {
                      const tSlots = t.maxPlayers - t.players.length;
                      const tReserved = Math.max(0, (tSlots - 1) * (activeEvent?.defaultBasePrice || 0));
                      const tMax = t.remainingBudget - tReserved;
                      const cantAfford = tMax < nextBase + increments[0];
                      const isSel = selectedTeam === t._id;
                      return (
                        <button key={t._id} className={`a-team${isSel ? ' sel' : ''}`} disabled={isPaused} aria-pressed={isSel}
                          onClick={() => setSelectedTeam(isSel ? '' : t._id)}>
                          {t.logo ? <img src={t.logo} alt={t.name} className="a-team-logo" /> : <div className="a-team-dot" style={{ background: t.color }} />}
                          <div className="a-team-name">{t.shortName}</div>
                          <div className="a-team-budget" style={{ color: cantAfford ? '#fb7185' : 'var(--text3)' }}>{formatCurrency(t.remainingBudget)}</div>
                          {cantAfford && <div className="a-team-warn">Low funds</div>}
                          {isSel && <div className="a-team-check"><Icon name="check" size={11} stroke={3} /></div>}
                        </button>
                      );
                    })}
                  </div>

                  {selectedTeamData && (
                    <div className="a-budget" style={{
                      background: budgetLow ? 'var(--red-soft)' : 'var(--green-soft)',
                      border: `1px solid ${budgetLow ? 'rgba(244,63,94,.25)' : 'rgba(34,197,94,.22)'}`,
                      color: budgetLow ? '#fb7185' : 'var(--green)',
                    }}>
                      <div className="a-budget-row">
                        <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="wallet" size={15} />{selectedTeamData.shortName} · Max bid</span>
                        <span style={{ fontWeight: 800 }}>{formatCurrency(Math.max(0, effectiveMaxBid))}</span>
                      </div>
                      {reservedBudget > 0 && (
                        <div className="a-budget-row" style={{ fontSize: '.7rem', opacity: .8 }}>
                          <span>Reserve {formatCurrency(reservedBudget)} for {remainingSlots - 1} slots</span>
                          <span>{formatCurrency(selectedTeamData.remainingBudget)} left</span>
                        </div>
                      )}
                      <div className="a-budget-bar">
                        <div className="a-budget-fill" style={{
                          width: `${Math.min(100, (selectedTeamData.remainingBudget / selectedTeamData.budget) * 100)}%`,
                          background: budgetLow ? '#f43f5e' : '#22c55e',
                        }} />
                      </div>
                    </div>
                  )}
                </div>

                {!isPaused && (
                  <div className="a-card">
                    <div className="a-section-label">
                      <span>Quick bid</span>
                      {!selectedTeam && <span style={{ color: 'var(--accent2)' }}>Pick a team first</span>}
                    </div>
                    <div className="a-quick">
                      <div className="a-quick-grid">
                        {increments.map(inc => {
                          const amt = nextBase + inc;
                          const ok = selectedTeamData ? amt <= effectiveMaxBid : true;
                          return (
                            <button key={inc} className="a-qbtn" disabled={!selectedTeam || !ok} onClick={() => handleBid(amt)}
                              style={{ borderColor: !ok ? 'rgba(244,63,94,.25)' : undefined }}>
                              <span className="a-qbtn-inc" style={!ok ? { color: '#fb7185' } : undefined}>+{formatCurrency(inc)}</span>
                              <span className="a-qbtn-total">{formatCurrency(amt)}</span>
                              {!ok && <span className="a-qbtn-over">Over budget</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="a-section-label"><span>Custom bid</span></div>
                    <div className="a-custom">
                      <input type="number" inputMode="numeric" placeholder={`Min ${formatCurrency(nextBase + 1)}`}
                        className={customOver ? 'bad' : ''} value={customBid} onChange={e => setCustomBid(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && selectedTeam && customBid && !customOver) { handleBid(Number(customBid)); setCustomBid(''); } }} />
                      <button className="a-custom-btn" disabled={!selectedTeam || !customBid || customOver}
                        onClick={() => { handleBid(Number(customBid)); setCustomBid(''); }}>
                        Bid
                      </button>
                    </div>
                    {customOver && (
                      <div className="a-custom-warn">
                        <Icon name="alert" size={14} /> Max {formatCurrency(effectiveMaxBid)} · Reserve {formatCurrency(reservedBudget)} for {remainingSlots - 1} slots
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sticky actions */}
          <div className="a-controls">
            <button className="a-ctrl sold" disabled={!hasBid || loading}
              onClick={() => setConfirmAction({ type: 'sold', label: 'Confirm sale', fn: handleSold })}>
              <Icon name="gavel" size={19} /> Sold{hasBid ? ` · ${formatCurrency(currentAuction.currentBid)}` : ' · No bids'}
            </button>
            <button className="a-ctrl unsold" disabled={loading}
              onClick={() => setConfirmAction({ type: 'unsold', label: 'Mark as unsold?', fn: handleUnsold })}>
              <Icon name="x" size={17} /> Unsold
            </button>
            <button className="a-ctrl pause" disabled={loading} onClick={handlePause}>
              <Icon name={isPaused ? 'play' : 'pause'} size={16} /> {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button className="a-ctrl undo" disabled={currentAuction.bids.length === 0} onClick={handleUndo}>
              <Icon name="undo" size={16} /> Undo bid
            </button>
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
            {[...(currentAuction?.bids || [])].reverse().map((b, i) => (
              <div key={i} className="a-hist-row" style={{ background: i === 0 ? 'var(--green-soft)' : undefined }}>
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
          <div className="a-plist">
            {filteredAvailable.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text3)' }}>
                <Icon name="checkCircle" size={34} style={{ color: 'var(--green)', marginBottom: 8 }} />
                <div style={{ fontSize: '.88rem' }}>{search ? 'No players match your search' : 'All players auctioned'}</div>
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