import { useEffect, useState } from 'react';
import { ANNOUNCE_SECONDS } from '../utils/announce';

/**
 * Admin-side countdown shown after a player is selected, while the big screen
 * announces that player's stats. `startedAt` is a Date.now() timestamp set by
 * the Auction page when a player is started.
 */
export default function AnnounceBar({ startedAt, active }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!startedAt) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [startedAt]);

  if (!active || !startedAt) return null;
  const total = ANNOUNCE_SECONDS * 1000;
  const left = Math.max(0, total - (now - startedAt));
  if (left <= 0) return null;

  return (
    <div style={{ position: 'relative', overflow: 'hidden', margin: '10px 14px 0', padding: '10px 14px', borderRadius: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <div>
        <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--accent)' }}>Announcing player stats on the big screen</div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text3)', marginTop: 2 }}>Start taking bids when the timer ends</div>
      </div>
      <div style={{ fontFamily: 'Rajdhani, sans-serif', fontSize: '1.7rem', fontWeight: 800, color: 'var(--accent)', minWidth: 44, textAlign: 'right' }}>
        {Math.ceil(left / 1000)}s
      </div>
      <div style={{ position: 'absolute', left: 0, bottom: 0, height: 3, width: `${(left / total) * 100}%`, background: 'var(--accent)', transition: 'width .25s linear' }} />
    </div>
  );
}