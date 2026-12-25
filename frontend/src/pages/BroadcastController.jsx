import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import { broadcastApi } from '../utils/broadcastApi';

/* Admin page: decide what the big screen (the viewer page) shows.
   It always works on the auction selected in the sidebar, so there is no second auction picker here.
   (Or pass the event's viewer token: <BroadcastController token={event.viewerToken} />) */

const SCREENS = [
  { id: 'auto', icon: '🔁', label: 'Regular loop', desc: 'The normal slides for the stage the auction is in' },
  { id: 'purse', icon: '💰', label: 'Team purse', desc: 'What every team has left to spend' },
  { id: 'players', icon: '👤', label: 'Upcoming players', desc: 'By playing role or by a form question' },
  { id: 'result', icon: '🏷️', label: 'Last result', desc: 'The last player sold or unsold' },
  { id: 'teams', icon: '🛡️', label: 'Teams', desc: 'All teams, then one slide for each' },
  { id: 'event', icon: '🏆', label: 'Event info', desc: 'Auction name, teams, players, purse' },
  { id: 'sponsors', icon: '🤝', label: 'Sponsors', desc: 'The partners and each sponsor' },
];

const screenOf = (id) => SCREENS.find(s => s.id === id) || SCREENS[0];

/* same grouping the viewer page uses */
const groupOf = (p, by) => {
  if (typeof by === 'string' && by.startsWith('answer:')) {
    const a = (p.answers || []).find(x => x.key === by.slice(7));
    return (a && String(a.value).trim()) || 'Not answered';
  }
  return p.role || 'Other';
};

const card = { background: 'var(--bg1, var(--bg2))', border: '1px solid var(--border)', borderRadius: 14, padding: 20, marginBottom: 18 };
const h3 = { margin: '0 0 4px', fontSize: '1.02rem', fontWeight: 700 };
const hint = { margin: '0 0 14px', color: 'var(--text3)', fontSize: '0.84rem', lineHeight: 1.5 };

export default function BroadcastController({ token: tokenProp }) {
  const { activeEvent } = useApp();          // the auction chosen in the sidebar
  const [bc, setBc] = useState(null);
  const [live, setLive] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const token = tokenProp ? String(tokenProp).trim() : (activeEvent?.viewerToken || '');

  // the auction changed: forget everything that belonged to the previous one at once
  useEffect(() => { setBc(null); setLive(null); setErr(''); }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    try { setBc(await broadcastApi.adminGet(token)); setErr(''); } catch (e) { setErr(e.message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  /* the live auction data gives the player counts for the group chips */
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    const pull = () => api.getEventLive(token).then(d => { if (alive) setLive(d); }).catch(() => {});
    pull();
    const id = setInterval(pull, 8000);
    return () => { alive = false; clearInterval(id); };
  }, [token]);

  const flash = (msg) => { setNote(msg); setTimeout(() => setNote(''), 2200); };

  /* every click goes on screen straight away */
  const push = async (patch) => {
    setBc(b => ({ ...(b || {}), ...patch }));
    setSaving(true); setErr('');
    try { setBc(await broadcastApi.update(token, patch)); }
    catch (e) { setErr(e.message); load(); }
    finally { setSaving(false); }
  };

  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); flash(`${what} copied`); } catch (e) { flash('Copy failed, select it by hand'); }
  };

  const makeCode = async () => {
    if (bc?.auctioneerCode && !window.confirm('Replace the auctioneer code? The old code stops working for new logins.')) return;
    setErr('');
    try { setBc(await broadcastApi.newCode(token)); flash('New code created'); } catch (e) { setErr(e.message); }
  };

  const by = bc?.playersBy || 'role';

  /* the registration form questions that players have answers for */
  const questions = useMemo(() => {
    const m = new Map();
    (live?.players || []).forEach(p => (p.answers || []).forEach(a => { if (a.key && !m.has(a.key)) m.set(a.key, a.label || a.key); }));
    return [...m.entries()];
  }, [live]);

  const groups = useMemo(() => {
    const m = new Map();
    (live?.players || []).filter(p => p.status === 'Available' && p.inAuction !== false).forEach(p => {
      const k = groupOf(p, by);
      m.set(k, (m.get(k) || 0) + 1);
    });
    return [...m.entries()];
  }, [live, by]);
  const upcoming = groups.reduce((n, [, c]) => n + c, 0);
  const byLabel = by === 'role' ? 'playing role' : (questions.find(([k]) => `answer:${k}` === by)?.[1] || 'group');

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const last = live?.history?.[0];

  if (!token) {
    return (
      <div>
        <div className="page-header"><h1>📡 Broadcast controller</h1><p>Select an auction first</p></div>
        {err && <div style={{ ...card, borderColor: 'var(--red)', color: 'var(--red)', padding: 14 }}>{err}</div>}
      </div>
    );
  }

  const current = screenOf(bc?.mode);
  const onScreen = bc?.mode === 'players'
    ? `Upcoming players, ${bc.playersValue || `every ${byLabel} in turn`}`
    : current.label;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>📡 Broadcast controller</h1>
          <p>{activeEvent?.name ? `${activeEvent.name}. ` : ''}Choose what the big screen shows. A click goes on screen within a few seconds.</p>
        </div>
        <div style={{ alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem' }}>
          {saving && <span style={{ color: 'var(--text3)' }}>Saving…</span>}
          {note && <span style={{ color: 'var(--green)' }}>{note}</span>}
        </div>
      </div>

      {err && <div style={{ ...card, borderColor: 'var(--red)', color: 'var(--red)', padding: 14 }}>{err}</div>}

      <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ fontSize: '1.8rem' }}>{current.icon}</div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text3)' }}>On the big screen now</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{onScreen}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text3)', marginTop: 2 }}>
            {bc?.mode === 'auto'
              ? 'The regular loop is running. A player on the block always takes the screen.'
              : bc?.override ? 'This replaces the live bidding screen too.' : 'A player on the block still takes the screen while bidding.'}
          </div>
        </div>
        {bc?.mode !== 'auto' && <button className="btn btn-secondary" onClick={() => push({ mode: 'auto' })}>Back to the regular loop</button>}
      </div>

      <div style={card}>
        <h3 style={h3}>Screen</h3>
        <p style={hint}>Pick one. Only that is shown until you go back to the regular loop.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }}>
          {SCREENS.map(s => {
            const on = bc?.mode === s.id;
            const desc = s.id === 'result' && last
              ? `${last.status === 'Sold' ? 'Last sold' : 'Last unsold'}: ${last.player?.name || 'player'}`
              : s.desc;
            return (
              <button key={s.id} type="button" onClick={() => push({ mode: s.id })} aria-pressed={on}
                style={{
                  textAlign: 'left', cursor: 'pointer', padding: '12px 14px', borderRadius: 12, font: 'inherit', color: 'inherit',
                  background: on ? 'rgba(59,130,246,0.12)' : 'var(--bg2)',
                  border: `2px solid ${on ? 'var(--accent, #3b82f6)' : 'var(--border)'}`,
                }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  <span style={{ fontSize: '1.2rem' }}>{s.icon}</span>{s.label}
                  {on && <span style={{ marginLeft: 'auto', color: 'var(--green)', fontSize: '0.78rem', fontWeight: 600 }}>On screen</span>}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text3)', marginTop: 4, lineHeight: 1.45 }}>{desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {bc?.mode === 'players' && (
        <div style={card}>
          <h3 style={h3}>Upcoming players</h3>
          <p style={hint}>
            {upcoming} players still to come. Playing role means batsman, bowler, all-rounder and wicket-keeper.
            {questions.length > 0 && ' You can also group by an answer from the registration form.'}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
            <label htmlFor="bc-by" style={{ fontWeight: 600 }}>Group by</label>
            <select id="bc-by" className="form-control" value={by} style={{ maxWidth: 300 }}
              onChange={e => push({ playersBy: e.target.value, playersValue: '' })}>
              <option value="role">Playing role</option>
              {questions.map(([key, label]) => <option key={key} value={`answer:${key}`}>{label}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className={`btn btn-sm ${!bc.playersValue ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => push({ playersValue: '' })}>
              Every group in turn ({upcoming})
            </button>
            {groups.map(([name, count]) => (
              <button key={name} type="button" className={`btn btn-sm ${bc.playersValue === name ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => push({ playersValue: name })}>
                {name} ({count})
              </button>
            ))}
            {groups.length === 0 && <span style={{ color: 'var(--text3)', fontSize: '0.85rem' }}>No upcoming players to group.</span>}
          </div>
        </div>
      )}

      <div style={card}>
        <h3 style={h3}>While a player is on the block</h3>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: '0.92rem' }}>
          <input type="checkbox" checked={!!bc?.override} onChange={e => push({ override: e.target.checked })} style={{ width: 17, height: 17, marginTop: 2 }} />
          <span>
            Show the chosen screen even during bidding
            <span style={{ display: 'block', color: 'var(--text3)', fontSize: '0.82rem', marginTop: 2 }}>
              Off by default: the bidding screen takes over when a player is on the block, and your choice returns after the result.
              This only applies when a screen other than the regular loop is chosen.
            </span>
          </span>
        </label>
      </div>

      <div style={card}>
        <h3 style={h3}>Auctioneer desk</h3>
        <p style={hint}>The auctioneer opens the link and signs in with the code. The desk shows every team's bids and who is still in.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{
            fontFamily: 'monospace', fontSize: '1.5rem', letterSpacing: '0.18em', fontWeight: 700,
            padding: '8px 16px', borderRadius: 10, background: 'var(--bg2)', border: '1px solid var(--border)', minWidth: 160, textAlign: 'center',
          }}>{bc?.auctioneerCode || 'No code yet'}</div>
          {bc?.auctioneerCode && <button className="btn btn-secondary btn-sm" onClick={() => copy(bc.auctioneerCode, 'Code')}>Copy code</button>}
          <button className="btn btn-secondary btn-sm" onClick={makeCode}>{bc?.auctioneerCode ? 'Replace code' : 'Create code'}</button>
        </div>
        <LinkRow label="Auctioneer link" url={`${origin}/viewer/AUCTDESK`} onCopy={copy} />
      </div>

      <div style={card}>
        <h3 style={h3}>Big screen link</h3>
        <p style={hint}>Open this on the screen and press the full screen button.</p>
        <LinkRow label="Screen link" url={`${origin}/viewer/${token}`} onCopy={copy} />
      </div>
    </div>
  );
}

function LinkRow({ label, url, onCopy }) {
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <input className="form-control" readOnly value={url} onFocus={e => e.target.select()} aria-label={label} style={{ flex: 1, minWidth: 220 }} />
      <button className="btn btn-secondary btn-sm" onClick={() => onCopy(url, label)}>Copy link</button>
      <a className="btn btn-secondary btn-sm" href={url} target="_blank" rel="noopener noreferrer">Open</a>
    </div>
  );
}