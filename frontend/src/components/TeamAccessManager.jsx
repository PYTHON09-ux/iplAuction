import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../utils/api';

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

/* Admin panel: one login code per team for the team portal. */
export default function TeamAccessManager() {
  const { activeEvent, showToast } = useApp();
  const [rows, setRows] = useState([]);
  const [shown, setShown] = useState({});
  const [loading, setLoading] = useState(false);

  const portalUrl = `${window.location.origin}/viewer/team`;

  const load = async () => {
    if (!activeEvent) return setRows([]);
    setLoading(true);
    try { setRows(await api.getTeamCodes(activeEvent._id)); }
    catch (e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [activeEvent?._id]); // eslint-disable-line

  const copy = (text, msg) => navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(() => showToast(text, 'info'));

  const regen = async (r) => {
    if (!window.confirm(`Make a new code for ${r.name}? The old code stops working and anyone logged in is signed out.`)) return;
    try { const x = await api.regenTeamCode(r.teamId); setRows(rs => rs.map(y => y.teamId === r.teamId ? { ...y, code: x.code, loggedIn: 0 } : y)); showToast('New code ready'); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const toggle = async (r) => {
    try { const x = await api.setTeamAccess(r.teamId, !r.enabled); setRows(rs => rs.map(y => y.teamId === r.teamId ? { ...y, enabled: x.enabled, loggedIn: x.enabled ? y.loggedIn : 0 } : y)); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const btn = { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 8, padding: '6px 10px', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', fontFamily: "'Exo 2',sans-serif" };

  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
        <div style={{ fontFamily: 'Rajdhani,sans-serif', fontSize: '1.05rem', fontWeight: 700 }}>Team portal access</div>
        <button style={btn} onClick={() => copy(portalUrl, 'Portal link copied')}>📋 Copy portal link</button>
      </div>
      <div style={{ fontSize: '0.74rem', color: 'var(--text3)', marginBottom: 12, lineHeight: 1.5 }}>
        Each team opens <b style={{ color: 'var(--text2)' }}>{portalUrl}</b> and types its own code to see its purse, squad, highest bid and upcoming players.
      </div>

      {loading && rows.length === 0 ? <div style={{ color: 'var(--text3)', fontSize: '0.82rem' }}>Loading…</div>
        : rows.length === 0 ? <div style={{ color: 'var(--text3)', fontSize: '0.82rem', textAlign: 'center', padding: '10px 0' }}>Add teams to this auction first</div>
        : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rows.map(r => (
              <div key={r.teamId} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '9px 11px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, opacity: r.enabled ? 1 : 0.6 }}>
                <div style={{ width: 34, height: 34, borderRadius: 9, overflow: 'hidden', background: r.color || 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: '0.72rem', flex: 'none' }}>
                  {r.logo ? <img src={r.logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials(r.shortName || r.name)}
                </div>
                <div style={{ flex: '1 1 130px', minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', lineHeight: 1.45, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text3)' }}>{r.enabled ? (r.loggedIn ? `${r.loggedIn} signed in` : 'Not signed in') : 'Access off'}</div>
                </div>
                <code style={{ fontFamily: 'ui-monospace,Consolas,monospace', fontSize: '1.05rem', fontWeight: 800, letterSpacing: '0.2em', color: 'var(--accent)', minWidth: 96, textAlign: 'center' }}>
                  {shown[r.teamId] ? r.code : '••••••'}
                </code>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button style={btn} onClick={() => setShown(s => ({ ...s, [r.teamId]: !s[r.teamId] }))}>{shown[r.teamId] ? 'Hide' : 'Show'}</button>
                  <button style={btn} onClick={() => copy(`Team portal: ${portalUrl}\nTeam: ${r.name}\nCode: ${r.code}`, `Message for ${r.shortName || r.name} copied`)}>Copy message</button>
                  <button style={btn} onClick={() => regen(r)}>New code</button>
                  <button style={{ ...btn, color: r.enabled ? 'var(--red)' : 'var(--green)' }} onClick={() => toggle(r)}>{r.enabled ? 'Turn off' : 'Turn on'}</button>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}