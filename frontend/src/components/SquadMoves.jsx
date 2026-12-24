import { useEffect, useState } from 'react';
import { api, formatCurrency } from '../utils/api';

export default function SquadMoves({ teams, auctionEvent, onDone, onClose, showToast }) {
  const [mode, setMode] = useState('trade');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [outA, setOutA] = useState([]);
  const [outB, setOutB] = useState([]);
  const [cash, setCash] = useState('');
  const [unsold, setUnsold] = useState([]);
  const [pick, setPick] = useState('');
  const [release, setRelease] = useState('');
  const [busy, setBusy] = useState(false);

  const loadUnsold = () => api.getPlayers({ auctionEvent, status: 'Unsold' }).then(setUnsold).catch(e => showToast(e.message, 'error'));
  useEffect(() => { loadUnsold(); }, [auctionEvent]);

  const squad = (id) => (teams.find(t => t._id === id)?.players || []).filter(p => p.status === 'Sold');
  const toggle = (list, set, id) => set(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const reset = () => { setOutA([]); setOutB([]); setCash(''); setPick(''); setRelease(''); };

  const submit = async () => {
    if (!window.confirm(mode === 'trade' ? 'Confirm this trade?' : 'Sign this player?')) return;
    setBusy(true);
    try {
      if (mode === 'trade') await api.trade({ teamA: a, teamB: b, playersA: outA, playersB: outB, cash: Number(cash) || 0 });
      else await api.acquire({ teamId: a, playerId: pick, releaseId: release || undefined });
      showToast(mode === 'trade' ? 'Trade done' : 'Player signed');
      reset(); onDone(); loadUnsold();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const teamSelect = (value, set, label) => (
    <div className="form-group">
      <label>{label}</label>
      <select className="form-control" value={value} onChange={e => { set(e.target.value); reset(); }}>
        <option value="">Select team</option>
        {teams.map(t => <option key={t._id} value={t._id}>{t.name} ({formatCurrency(t.remainingBudget)} left)</option>)}
      </select>
    </div>
  );

  const checks = (id, list, set) => squad(id).map(p => (
    <label key={p._id} style={{ display: 'flex', gap: 8, padding: '8px 0' }}>
      <input type="checkbox" checked={list.includes(p._id)} onChange={() => toggle(list, set, p._id)} />
      {p.name}
    </label>
  ));

  const ready = mode === 'trade' ? a && b && a !== b && (outA.length || outB.length) : a && pick;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        <h2 className="modal-title">Squad moves</h2>
        <div className="chip-row" style={{ marginBottom: 12 }}>
          {[['trade', 'Trade'], ['unsold', 'Sign unsold player']].map(([k, label]) => (
            <button key={k} className={`filter-btn ${mode === k ? 'active' : ''}`} onClick={() => { setMode(k); reset(); }}>{label}</button>
          ))}
        </div>

        {mode === 'trade' ? (
          <>
            <div className="form-row">
              <div>{teamSelect(a, setA, 'Team A gives')}{checks(a, outA, setOutA)}</div>
              <div>{teamSelect(b, setB, 'Team B gives')}{checks(b, outB, setOutB)}</div>
            </div>
            <div className="form-group">
              <label>Cash from A to B (₹, negative if B pays A)</label>
              <input type="number" className="form-control" value={cash} onChange={e => setCash(e.target.value)} placeholder="0" />
            </div>
          </>
        ) : (
          <>
            {teamSelect(a, setA, 'Team')}
            <div className="form-group">
              <label>Unsold player (signed at base price)</label>
              <select className="form-control" value={pick} onChange={e => setPick(e.target.value)}>
                <option value="">{unsold.length ? 'Select player' : 'No unsold players'}</option>
                {unsold.map(p => <option key={p._id} value={p._id}>{p.name}, {p.role}, {formatCurrency(p.basePrice)}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Release a player (needed if the squad is full, no refund)</label>
              <select className="form-control" value={release} onChange={e => setRelease(e.target.value)}>
                <option value="">Release nobody</option>
                {squad(a).map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
          </>
        )}

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
          <button className="btn btn-primary" disabled={!ready || busy} onClick={submit}>
            {busy ? 'Saving…' : mode === 'trade' ? 'Confirm trade' : 'Sign player'}
          </button>
        </div>
      </div>
    </div>
  );
}