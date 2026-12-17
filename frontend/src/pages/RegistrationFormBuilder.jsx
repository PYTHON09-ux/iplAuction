import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../utils/api';
import RegFieldInput, { FIELD_CSS } from '../components/RegFieldInput';

const TYPES = [
  ['text', 'Short text'], ['textarea', 'Long text'], ['number', 'Number'], ['select', 'Choose from a list'],
  ['email', 'Email'], ['tel', 'Phone number'], ['date', 'Date'],
];
const QUICK = [
  { label: 'T-shirt size', type: 'select', options: ['S', 'M', 'L', 'XL', 'XXL'] },
  { label: 'Blood group', type: 'select', options: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] },
  { label: 'Date of birth', type: 'date' },
  { label: 'Village / area', type: 'text' },
  { label: 'Previous team', type: 'text' },
  { label: 'Anything else we should know', type: 'textarea' },
];
const newKey = () => `c_${Math.random().toString(36).slice(2, 8).padEnd(6, 'x')}`;

const CSS = `
.fb{display:flex;flex-direction:column;gap:14px}
.fb *{box-sizing:border-box}
.fb-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.fb-top h1{margin:0;font-family:Rajdhani,sans-serif;font-size:1.6rem;font-weight:700;line-height:1.3}
.fb-top p{margin:2px 0 0;color:var(--text2);font-size:.82rem}
.fb-btn{padding:9px 14px;border-radius:9px;border:1px solid var(--border);background:var(--bg3);color:var(--text);font-family:'Exo 2',sans-serif;font-size:.8rem;font-weight:700;cursor:pointer;min-height:40px}
.fb-btn.primary{background:var(--accent);border-color:var(--accent);color:#000}
.fb-btn:disabled{opacity:.45;cursor:not-allowed}
.fb-btn.danger{color:var(--red)}
.fb-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px;align-items:start}
.fb-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px;min-width:0}
.fb-card h3{margin:0 0 10px;font-family:Rajdhani,sans-serif;font-size:1.05rem;font-weight:700}
.fb-list{display:flex;flex-direction:column;gap:8px}
.fb-field{background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:10px 12px}
.fb-field.off{opacity:.6}
.fb-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.fb-mv{display:flex;flex-direction:column;gap:2px}
.fb-mv button{width:28px;height:22px;border:1px solid var(--border);background:var(--bg3);color:var(--text2);border-radius:5px;font-size:.7rem;cursor:pointer;line-height:1}
.fb-mv button:disabled{opacity:.3;cursor:default}
.fb-in{flex:1 1 150px;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:.88rem;outline:none;font-family:inherit}
.fb-in:focus{border-color:var(--accent)}
.fb-tag{padding:2px 9px;border-radius:99px;font-size:.66rem;font-weight:800;background:var(--bg3);color:var(--text2);border:1px solid var(--border);white-space:nowrap}
.fb-tog{display:flex;align-items:center;gap:6px;font-size:.76rem;color:var(--text2);cursor:pointer;white-space:nowrap}
.fb-tog input{width:16px;height:16px;accent-color:var(--accent)}
.fb-more{margin-top:9px;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fb-more label{font-size:.66rem;font-weight:700;color:var(--text3);display:flex;flex-direction:column;gap:4px}
.fb-more .wide{grid-column:1/-1}
.fb-more textarea{min-height:76px;resize:vertical;line-height:1.5}
.fb-lock{font-size:.7rem;color:var(--text3)}
.fb-add{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.fb-chips{display:flex;gap:6px;flex-wrap:wrap}
.fb-chip{padding:5px 11px;border-radius:99px;border:1px dashed var(--border);background:transparent;color:var(--text2);font-size:.74rem;font-weight:700;cursor:pointer}
.fb-chip:hover{border-color:var(--accent);color:var(--accent)}
.fb-prev{position:sticky;top:10px;--rf-bg:var(--bg3);--rf-line:var(--border);--rf-text:var(--text);--rf-muted:var(--text2);--rf-bad:var(--red);--rf-focus:var(--accent)}
.fb-phone{border:1px solid var(--border);border-radius:16px;padding:14px;background:var(--bg2);max-height:78vh;overflow:auto}
.fb-pphoto{display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:14px;color:var(--text2);font-size:.78rem}
.fb-pph{width:96px;height:96px;border-radius:50%;border:3px dashed var(--border);display:flex;align-items:center;justify-content:center;text-align:center;padding:8px;font-size:.7rem}
.fb-pgo{width:100%;padding:12px;border-radius:10px;border:0;background:linear-gradient(120deg,#f58220,#ff9a3d);color:#fff;font-weight:800;margin-top:4px}
.fb-saved{font-size:.74rem;color:var(--text3)}
@media (max-width:900px){.fb-grid{grid-template-columns:1fr}.fb-prev{position:static}.fb-more{grid-template-columns:1fr}}
`;

export default function RegistrationFormBuilder({ onBack }) {
  const { activeEvent, showToast } = useApp();
  const eventId = activeEvent?._id;
  const [fields, setFields] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(null);
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState('text');
  const [pv, setPv] = useState({});
  const loaded = useRef('');

  useEffect(() => {
    if (!eventId || loaded.current === eventId) return;
    loaded.current = eventId;
    api.getRegForm(eventId).then(r => { setFields(r.fields); setDirty(false); }).catch(e => showToast(e.message, 'error'));
  }, [eventId]); // eslint-disable-line

  // closing the tab with unsaved changes asks first
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (fn) => { setFields(fn); setDirty(true); };
  const upd = (key, patch) => change(fs => fs.map(f => (f.key === key ? { ...f, ...patch } : f)));
  const move = (i, d) => change(fs => { const a = [...fs]; const j = i + d; if (j < 0 || j >= a.length) return fs; [a[i], a[j]] = [a[j], a[i]]; return a; });
  const remove = (key) => { if (window.confirm('Remove this field? Answers already collected are kept.')) change(fs => fs.filter(f => f.key !== key)); };

  const add = (label, type, options) => {
    const t = (label || '').trim();
    if (!t) return showToast('Give the field a name', 'error');
    const f = { key: newKey(), label: t, type, required: false, enabled: true, builtin: false, locked: false, options: type === 'select' ? (options || ['Yes', 'No']) : undefined, placeholder: '', help: '' };
    change(fs => [...fs, f]);
    setOpen(f.key); setNewLabel('');
  };

  const save = async () => {
    setSaving(true);
    try {
      const r = await api.saveRegForm(eventId, fields);
      setFields(r.fields); setDirty(false);
      showToast('Registration form saved');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const reset = async () => {
    if (!window.confirm('Go back to the standard form? Your changes and extra fields are removed.')) return;
    try { const r = await api.resetRegForm(eventId); setFields(r.fields); setDirty(false); showToast('Standard form restored'); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const back = () => { if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return; onBack?.(); };

  if (!activeEvent) return <div className="fb"><style>{CSS}</style><button className="fb-btn" onClick={onBack}>← Back</button><p>Select an auction first.</p></div>;

  const live = (fields || []).filter(f => f.enabled);

  return (
    <div className="fb">
      <style>{CSS + FIELD_CSS}</style>

      <div className="fb-top">
        <button className="fb-btn" onClick={back}>← Back</button>
        <div style={{ flex: 1, minWidth: 180 }}>
          <h1>Registration form</h1>
          <p>{activeEvent.name}: choose what players are asked when they register</p>
        </div>
        <button className="fb-btn danger" onClick={reset}>Standard form</button>
        <button className="fb-btn primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}</button>
      </div>

      {!fields ? <div className="fb-card">Loading…</div> : (
        <div className="fb-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div className="fb-card">
              <h3>Fields</h3>
              <div className="fb-list">
                {fields.map((f, i) => (
                  <div key={f.key} className={`fb-field${f.enabled ? '' : ' off'}`}>
                    <div className="fb-row">
                      <div className="fb-mv">
                        <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">▲</button>
                        <button onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label="Move down">▼</button>
                      </div>
                      <input className="fb-in" value={f.label} maxLength={60} onChange={e => upd(f.key, { label: e.target.value })} aria-label="Field name" />
                      <span className="fb-tag">{f.type === 'photo' ? 'Photo' : (TYPES.find(t => t[0] === f.type)?.[1] || f.type)}</span>
                      <label className="fb-tog" title={f.locked ? 'Always asked' : ''}>
                        <input type="checkbox" checked={f.enabled} disabled={f.locked} onChange={e => upd(f.key, { enabled: e.target.checked, required: e.target.checked ? f.required : false })} /> Show
                      </label>
                      <label className="fb-tog">
                        <input type="checkbox" checked={f.required} disabled={f.locked || !f.enabled} onChange={e => upd(f.key, { required: e.target.checked })} /> Required
                      </label>
                      <button className="fb-btn" style={{ minHeight: 32, padding: '4px 10px' }} onClick={() => setOpen(open === f.key ? null : f.key)}>{open === f.key ? 'Close' : 'More'}</button>
                    </div>
                    {f.locked && <div className="fb-lock" style={{ marginTop: 6 }}>The auction needs this one, so it is always shown and required. You can still rename it.</div>}
                    {open === f.key && (
                      <div className="fb-more">
                        {f.type !== 'photo' && (
                          <label>Hint inside the box<input className="fb-in" value={f.placeholder || ''} maxLength={80} onChange={e => upd(f.key, { placeholder: e.target.value })} /></label>
                        )}
                        <label className={f.type === 'photo' ? 'wide' : ''}>Small note under the box<input className="fb-in" value={f.help || ''} maxLength={200} onChange={e => upd(f.key, { help: e.target.value })} /></label>
                        {f.type === 'select' && !f.fixedOptions && (
                          <label className="wide">Choices, one on each line
                            <textarea className="fb-in" value={(f.options || []).join('\n')} onChange={e => upd(f.key, { options: e.target.value.split('\n') })} />
                          </label>
                        )}
                        {f.type === 'select' && f.fixedOptions && <div className="fb-lock wide">The choices of this field are fixed because the auction uses them.</div>}
                        {!f.builtin && (
                          <div className="wide"><button className="fb-btn danger" onClick={() => remove(f.key)}>Delete this field</button></div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="fb-card">
              <h3>Add a field</h3>
              <div className="fb-add">
                <input className="fb-in" placeholder="Name of the new field" value={newLabel} maxLength={60} onChange={e => setNewLabel(e.target.value)} onKeyDown={e => e.key === 'Enter' && add(newLabel, newType)} />
                <select className="fb-in" style={{ flex: '0 1 190px' }} value={newType} onChange={e => setNewType(e.target.value)}>
                  {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <button className="fb-btn primary" onClick={() => add(newLabel, newType)}>Add</button>
              </div>
              <div className="fb-chips">
                {QUICK.map(q => <button key={q.label} className="fb-chip" onClick={() => add(q.label, q.type, q.options)}>+ {q.label}</button>)}
              </div>
              <p className="fb-saved" style={{ marginTop: 10 }}>New fields are optional until you tick Required. Players' answers are saved with each registration and appear in the PDF report.</p>
            </div>
          </div>

          <div className="fb-prev">
            <div className="fb-card">
              <h3>What players will see</h3>
              <div className="fb-phone">
                {live.map(f => f.type === 'photo' ? (
                  <div className="fb-pphoto" key={f.key}><div className="fb-pph">{f.label}{f.required ? ' *' : ''}</div></div>
                ) : (
                  <RegFieldInput key={f.key} field={f} value={pv[f.key] ?? f.defaultValue ?? ''} onChange={v => setPv(x => ({ ...x, [f.key]: v }))} />
                ))}
                <button className="fb-pgo" type="button" disabled>Register</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}