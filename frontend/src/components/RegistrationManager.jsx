import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency } from '../utils/api';
import { exportPlayersPdf, printPlayersReport } from '../utils/playersPdf';

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const btn = { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 8, padding: '7px 11px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: "'Exo 2',sans-serif" };
const field = { background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 7, padding: '6px 8px', fontSize: '0.8rem', width: '100%', minWidth: 0, outline: 'none' };

/* one pending registration with its approve controls */
function RegCard({ r, defaultBase, canMessage, onApprove, onReject, onDelete, onStats, onNotify }) {
  const [base, setBase] = useState(defaultBase);
  const [st, setSt] = useState({ matches: r.stats?.matches || 0, runs: r.stats?.runs || 0, wickets: r.stats?.wickets || 0, average: r.stats?.average || 0 });
  const [busy, setBusy] = useState(false);
  const pending = r.status === 'Pending';
  const kind = r.status === 'Approved' ? 'approved' : 'registered';
  const lastEmail = [...(r.notifications || [])].reverse().find(n => n.channel === 'email');

  const fetchStats = async () => {
    setBusy(true);
    const s = await onStats(r);
    if (s) setSt(s);
    setBusy(false);
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 12 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ width: 54, height: 54, borderRadius: '50%', overflow: 'hidden', background: 'var(--bg3)', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
          {r.imageUrl ? <img src={r.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials(r.name)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.45, overflowWrap: 'anywhere' }}>{r.name}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text2)', lineHeight: 1.5 }}>
            {[r.role, r.battingStyle, r.bowlingStyle, r.age && `Age ${r.age}`, r.jerseyNumber != null && `#${r.jerseyNumber}`].filter(Boolean).join(', ')}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text3)', lineHeight: 1.6 }}>📞 {r.mobile}{r.email ? `  ✉ ${r.email}` : ''}</div>
          {r.motherName && <div style={{ fontSize: '0.74rem', color: 'var(--text2)', lineHeight: 1.6 }}>Mother: {r.motherName}</div>}
          {(r.answers || []).map(a => <div key={a.key} style={{ fontSize: '0.72rem', color: 'var(--text3)', lineHeight: 1.6 }}>{a.label}: {a.value}</div>)}
        </div>
        {!pending && <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: 99, background: r.status === 'Approved' ? 'rgba(22,217,117,.14)' : 'rgba(240,74,74,.14)', color: r.status === 'Approved' ? 'var(--green)' : 'var(--red)' }}>{r.status}</span>}
      </div>

      {r.status !== 'Rejected' && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
          {lastEmail && (
            <span title={lastEmail.error || ''} style={{ fontSize: '0.66rem', fontWeight: 800, padding: '3px 8px', borderRadius: 99, background: lastEmail.status === 'sent' ? 'rgba(22,217,117,.14)' : 'rgba(240,74,74,.14)', color: lastEmail.status === 'sent' ? 'var(--green)' : 'var(--red)' }}>
              Email {lastEmail.status}{lastEmail.status === 'failed' && lastEmail.error ? `: ${lastEmail.error.slice(0, 40)}` : ''}
            </span>
          )}
          {canMessage && (
            r.email
              ? <button style={btn} onClick={() => onNotify(r, kind)}>✉ {lastEmail ? 'Resend email' : 'Send email'}</button>
              : <span style={{ fontSize: '0.68rem', color: 'var(--text3)' }}>No email address given</span>
          )}
        </div>
      )}

      {pending && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(86px,1fr))', gap: 8, marginTop: 10 }}>
            {[['Base price', base, setBase], ['Matches', st.matches, v => setSt(s => ({ ...s, matches: v }))], ['Runs', st.runs, v => setSt(s => ({ ...s, runs: v }))], ['Wickets', st.wickets, v => setSt(s => ({ ...s, wickets: v }))], ['Average', st.average, v => setSt(s => ({ ...s, average: v }))]].map(([l, v, set]) => (
              <label key={l} style={{ fontSize: '0.64rem', color: 'var(--text3)', fontWeight: 700 }}>{l}
                <input type="number" min="0" style={{ ...field, marginTop: 3 }} value={v} onChange={e => set(e.target.value)} />
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button style={{ ...btn, background: 'var(--accent)', color: '#000', borderColor: 'var(--accent)' }} onClick={() => onApprove(r, { basePrice: Number(base), stats: { matches: Number(st.matches), runs: Number(st.runs), wickets: Number(st.wickets), average: Number(st.average) } })}>✅ Approve and add player</button>
            <button style={btn} onClick={fetchStats} disabled={busy}>{busy ? 'Fetching…' : '📊 Fetch stats'}</button>
            <button style={{ ...btn, color: 'var(--red)' }} onClick={() => onReject(r)}>Reject</button>
          </div>
        </>
      )}
      {r.status === 'Rejected' && <div style={{ marginTop: 8 }}><button style={{ ...btn, color: 'var(--red)' }} onClick={() => onDelete(r)}>Delete</button></div>}
    </div>
  );
}

/* Admin panel: the public self-registration link and the incoming registrations. */
export default function RegistrationManager({ onCustomize }) {
  const { activeEvent, showToast, refreshStats } = useApp();
  const [link, setLink] = useState(null);
  const [regs, setRegs] = useState([]);
  const [formFields, setFormFields] = useState([]);   // the registration form's fields (moved here from RegCard)
  const [tab, setTab] = useState('Pending');
  const [msgOpen, setMsgOpen] = useState(false);
  const [withPending, setWithPending] = useState(false);
  const [exportMsg, setExportMsg] = useState('');
  const [tpl, setTpl] = useState({ registerTemplate: '', approveTemplate: '' });
  const tplFor = useRef('');

  const eventId = activeEvent?._id;
  const url = link ? `${window.location.origin}/viewer/${link.token}` : '';

  const load = async () => {
    if (!eventId) { setLink(null); setRegs([]); setFormFields([]); return; }
    try {
      const [l, list, form] = await Promise.all([api.getRegLink(eventId), api.getRegistrations(eventId), api.getRegForm(eventId)]);
      setLink(l); setRegs(list);
      setFormFields(form.fields || []);
      if (tplFor.current !== eventId) {           // fill the text boxes once, never while someone is typing
        tplFor.current = eventId;
        setTpl({ registerTemplate: l.registerTemplate, approveTemplate: l.approveTemplate });
      }
    } catch (e) { showToast(e.message, 'error'); }
  };
  useEffect(() => {
    load();
    const id = setInterval(load, 15000);       // new sign-ups appear without a refresh
    return () => clearInterval(id);
  }, [eventId]); // eslint-disable-line

  const update = async (body) => {
    try { setLink(await api.updateRegLink(eventId, body)); } catch (e) { showToast(e.message, 'error'); }
  };

  const reset = async () => {
    if (!window.confirm('Make a new registration link? The current link stops working straight away.')) return;
    try { setLink(await api.resetRegLink(eventId)); showToast('New link ready'); } catch (e) { showToast(e.message, 'error'); }
  };

  const approve = async (r, body) => {
    try {
      await api.approveRegistration(r._id, body);
      showToast(`${r.name} added to the auction`);
      await load();
      refreshStats?.({ auctionEvent: eventId });
    } catch (e) { showToast(e.message, 'error'); }
  };
  const reject = async (r) => { try { await api.rejectRegistration(r._id); await load(); } catch (e) { showToast(e.message, 'error'); } };
  const remove = async (r) => { try { await api.deleteRegistration(r._id); await load(); } catch (e) { showToast(e.message, 'error'); } };
  const notifyOne = async (r, kind) => {
    // api.notifyRegistration(id, channel, kind): this panel only sends email
    try { await api.notifyRegistration(r._id, 'email', kind); showToast(`Email sent to ${r.name}`); }
    catch (e) { showToast(e.message, 'error'); }
    load();
  };
  const saveTemplates = async () => { await update(tpl); showToast('Messages saved'); };
  const stats = async (r) => {
    try { const x = await api.fetchRegStats(r._id); showToast('Stats filled in'); return x.stats; }
    catch (e) { showToast(e.message, 'error'); return null; }
  };

  const exportPdf = async () => {
    setExportMsg('Collecting players…');
    let data;
    try { data = await api.getPlayersExport(eventId, withPending); }
    catch (e) { setExportMsg(''); return showToast(e.message, 'error'); }
    try {
      const pages = await exportPlayersPdf(data, (i, n) => setExportMsg(`Drawing page ${i} of ${n}…`));
      showToast(`PDF ready, ${data.players.length} players on ${pages} page${pages === 1 ? '' : 's'}`);
    } catch (e) {
      // the PDF tools could not load: offer the print window instead
      if (window.confirm(`${e.message}\n\nOpen a printable page instead? Choose "Save as PDF" in the print window.`)) {
        try { printPlayersReport(data); } catch (e2) { showToast(e2.message, 'error'); }
      }
    } finally { setExportMsg(''); }
  };

  const shown = regs.filter(r => r.status === tab);
  const counts = link?.counts || { Pending: 0, Approved: 0, Rejected: 0 };
  const emailReady = !!link?.email?.configured;

  const UPDATABLE = ['age', 'jerseyNumber', 'battingStyle', 'bowlingStyle', 'nationality'];
  const updatable = formFields.filter(f => f.enabled && (f.type === 'photo' || !f.builtin || UPDATABLE.includes(f.key)));
  const toggleField = (k) => {
    const cur = link.updateFields || [];
    update({ updateFields: cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k] });
  };

  const MODES = [
    ['register', 'Registration only', { enabled: true, updateEnabled: false }],
    ['both', 'Registration + updates', { enabled: true, updateEnabled: true }],
    ['update', 'Updates only', { enabled: false, updateEnabled: true }],
    ['off', 'Everything closed', { enabled: false, updateEnabled: false }],
  ];
  const currentMode = link
    ? MODES.find(([, , v]) => v.enabled === !!link.enabled && v.updateEnabled === !!link.updateEnabled)?.[0]
    : null;

  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
      <div style={{ fontFamily: 'Rajdhani,sans-serif', fontSize: '1.05rem', fontWeight: 700, marginBottom: 4 }}>Player registration</div>
      <div style={{ fontSize: '0.74rem', color: 'var(--text3)', marginBottom: 12, lineHeight: 1.5 }}>
        Players open the link, add their photo and details, and show up here for you to approve.
      </div>

      {link && (
        <>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 10px', marginBottom: 10, opacity: link.enabled ? 1 : 0.65 }}>
            <span style={{ flex: 1, minWidth: 0, fontFamily: 'monospace', fontSize: '0.74rem', color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url}</span>
            <button style={btn} onClick={() => navigator.clipboard.writeText(url).then(() => showToast('Registration link copied')).catch(() => showToast(url, 'info'))}>📋 Copy</button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
            <button style={{ ...btn, background: link.enabled ? 'rgba(22,217,117,.14)' : 'var(--bg3)', color: link.enabled ? 'var(--green)' : 'var(--text)' }} onClick={() => update({ enabled: !link.enabled })}>
              {link.enabled ? '● Link is ON, tap to turn off' : '○ Link is OFF, tap to turn on'}
            </button>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text2)', cursor: 'pointer' }}>
              <input type="checkbox" checked={link.autoApprove} onChange={e => update({ autoApprove: e.target.checked })} />
              Add players without my approval
            </label>
            <button style={{ ...btn, marginLeft: 'auto' }} onClick={reset}>🔄 New link</button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12, padding: '10px 12px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10 }}>
            <button style={btn} onClick={() => onCustomize?.()}>🛠 Customize form</button>
            <button style={{ ...btn, background: 'var(--accent)', color: '#000', borderColor: 'var(--accent)' }} onClick={exportPdf} disabled={!!exportMsg}>{exportMsg || '📄 Export players PDF'}</button>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', color: 'var(--text2)', cursor: 'pointer' }}>
              <input type="checkbox" checked={withPending} onChange={e => setWithPending(e.target.checked)} /> Include players waiting for approval
            </label>
          </div>

          <div style={{ border: '1px solid var(--border)', borderRadius: 10, marginBottom: 12, overflow: 'hidden' }}>
            <button onClick={() => setMsgOpen(o => !o)} style={{ width: '100%', textAlign: 'left', background: 'var(--bg2)', border: 0, color: 'var(--text)', padding: '10px 12px', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', fontFamily: "'Exo 2',sans-serif" }}>
              <span>✉ Emails to players</span>
              <span style={{ color: emailReady ? 'var(--green)' : 'var(--text3)', fontSize: '0.72rem' }}>
                {emailReady ? `Email connected (${link.email.provider})` : 'Email not set up'} {msgOpen ? '▲' : '▼'}
              </span>
            </button>
            {msgOpen && (
              <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {!emailReady && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text2)', background: 'rgba(245,158,11,.08)', border: '1px solid rgba(245,158,11,.25)', borderRadius: 8, padding: '8px 10px', lineHeight: 1.5 }}>
                    Add <b>BREVO_API_KEY</b> and <b>EMAIL_FROM</b> to the server settings to send emails.
                  </div>
                )}
                {[['emailOnRegister', 'Email when a player registers'], ['emailOnApprove', 'Email when you approve a player']].map(([k, label]) => (
                  <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!link[k]} onChange={e => update({ [k]: e.target.checked })} /> {label}
                  </label>
                ))}
                {[['registerTemplate', 'Email after registering', link.defaults?.register], ['approveTemplate', 'Email after approval', link.defaults?.approve]].map(([k, label, def]) => (
                  <label key={k} style={{ fontSize: '0.7rem', color: 'var(--text3)', fontWeight: 700 }}>{label}
                    <textarea rows={4} style={{ ...field, marginTop: 4, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }} value={tpl[k]} placeholder={def} onChange={e => setTpl(t => ({ ...t, [k]: e.target.value }))} />
                  </label>
                ))}
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button style={{ ...btn, background: 'var(--accent)', color: '#000', borderColor: 'var(--accent)' }} onClick={saveTemplates}>Save emails</button>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text3)' }}>Use {'{name}'} and {'{event}'}. Leave a box empty to use the text shown in it. Emails only go to players who gave an email address.</span>
                </div>
              </div>
            )}
          </div>

          {/* the update link: which fields players already in the list can fill in */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, marginBottom: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>What can players do on this link?</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {MODES.map(([k, label, v]) => (
                <button key={k} type="button" onClick={() => update(v)}
                  style={{ ...btn, background: currentMode === k ? 'var(--accent)' : 'var(--bg3)', color: currentMode === k ? '#000' : 'var(--text)', borderColor: currentMode === k ? 'var(--accent)' : 'var(--border)' }}>
                  {label}
                </button>
              ))}
            </div>
            {link.updateEnabled && (
              <>
                <div style={{ fontSize: '0.72rem', color: 'var(--text3)', lineHeight: 1.5 }}>
                  Players search their name, then fill only the fields ticked below. Add fields like "Jersey size" under Customize form.
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {updatable.map(f => (
                    <label key={f.key} style={{ ...btn, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input type="checkbox" checked={(link.updateFields || []).includes(f.key)} onChange={() => toggleField(f.key)} /> {f.label}
                    </label>
                  ))}
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', color: 'var(--text2)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!link.updateLockFilled} onChange={e => update({ updateLockFilled: e.target.checked })} />
                  Lock fields that already have a value (players can only fill what is missing)
                </label>
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {['Pending', 'Approved', 'Rejected'].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{ ...btn, flex: 1, background: tab === t ? 'var(--accent)' : 'var(--bg3)', color: tab === t ? '#000' : 'var(--text)', borderColor: tab === t ? 'var(--accent)' : 'var(--border)' }}>
                {t} ({counts[t] ?? 0})
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <div style={{ color: 'var(--text3)', fontSize: '0.82rem', textAlign: 'center', padding: '14px 0' }}>
              {tab === 'Pending' ? 'No registrations waiting' : `Nothing ${tab.toLowerCase()} yet`}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {shown.map(r => (
                <RegCard key={r._id} r={r} defaultBase={activeEvent?.defaultBasePrice || 0} canMessage={emailReady} onApprove={approve} onReject={reject} onDelete={remove} onStats={stats} onNotify={notifyOne} />
              ))}
            </div>
          )}
          <div style={{ fontSize: '0.7rem', color: 'var(--text3)', marginTop: 10, lineHeight: 1.5 }}>
            Base price starts at {formatCurrency(activeEvent?.defaultBasePrice || 0)}, the auction default. "Fetch stats" works only when the server is connected to a stats service; otherwise type the numbers in.
          </div>
        </>
      )}
    </div>
  );
}