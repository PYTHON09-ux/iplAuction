import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../utils/api';
import RegFieldInput, { FIELD_CSS } from '../components/RegFieldInput';

const TYPES = [
  ['text', 'Short text', 'Aa'], ['textarea', 'Long text', '¶'], ['number', 'Number', '#'], ['select', 'Choice', '◉'],
  ['email', 'Email', '@'], ['tel', 'Phone', '☎'], ['date', 'Date', '▦'],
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

/* type a choice and press Enter or comma; tap x to remove */
function OptionEditor({ value, onChange }) {
  const [draft, setDraft] = useState('');
  const opts = (value || []).filter(Boolean);
  const commit = () => {
    const t = draft.trim().slice(0, 40);
    if (t && !opts.includes(t)) onChange([...opts, t]);
    setDraft('');
  };
  return (
    <div className="fb-oe">
      {opts.map(o => (
        <span key={o} className="fb-oc">{o}<button type="button" aria-label={`Remove ${o}`} onClick={() => onChange(opts.filter(x => x !== o))}>×</button></span>
      ))}
      <input
        className="fb-oi" value={draft} placeholder={opts.length ? 'Add another…' : 'Type a choice, press Enter'}
        onChange={e => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); }
          else if (e.key === 'Backspace' && !draft && opts.length) onChange(opts.slice(0, -1));
        }}
      />
    </div>
  );
}

const CSS = `
.fb{display:flex;flex-direction:column;gap:16px}
.fb *{box-sizing:border-box}
.fb-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.fb-top h1{margin:0;font-family:Rajdhani,sans-serif;font-size:1.7rem;font-weight:700;line-height:1.3}
.fb-top p{margin:2px 0 0;color:var(--text2);font-size:.82rem}
.fb-btn{padding:9px 15px;border-radius:10px;border:1px solid var(--border);background:var(--bg3);color:var(--text);font-family:'Exo 2',sans-serif;font-size:.8rem;font-weight:700;cursor:pointer;min-height:40px;transition:border-color .15s,background .15s}
.fb-btn:hover:not(:disabled){border-color:var(--accent)}
.fb-btn:focus-visible,.fb-chip:focus-visible,.fb-type:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.fb-btn.primary{background:var(--accent);border-color:var(--accent);color:#000}
.fb-btn:disabled{opacity:.45;cursor:not-allowed}
.fb-btn.danger{color:var(--red)}
.fb-btn.sm{min-height:32px;padding:4px 11px}
.fb-grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;align-items:start}
.fb-card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px;min-width:0}
.fb-card h3{margin:0 0 4px;font-family:Rajdhani,sans-serif;font-size:1.1rem;font-weight:700}
.fb-sub{margin:0 0 12px;font-size:.76rem;color:var(--text3);line-height:1.5}
.fb-list{display:flex;flex-direction:column;gap:8px}
.fb-field{background:var(--bg2);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:12px;padding:10px 12px;transition:opacity .15s}
.fb-field.off{opacity:.55;border-left-color:var(--border)}
.fb-field.open{border-color:var(--accent)}
.fb-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.fb-mv{display:flex;flex-direction:column;gap:2px}
.fb-mv button{width:28px;height:22px;border:1px solid var(--border);background:var(--bg3);color:var(--text2);border-radius:5px;font-size:.7rem;cursor:pointer;line-height:1}
.fb-mv button:disabled{opacity:.3;cursor:default}
.fb-in{flex:1 1 150px;min-width:0;padding:8px 10px;border-radius:9px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:.88rem;outline:none;font-family:inherit}
.fb-in:focus{border-color:var(--accent)}
.fb-tag{padding:2px 9px;border-radius:99px;font-size:.66rem;font-weight:800;background:var(--bg3);color:var(--text2);border:1px solid var(--border);white-space:nowrap}
.fb-sw{display:flex;align-items:center;gap:7px;font-size:.76rem;color:var(--text2);cursor:pointer;white-space:nowrap;user-select:none}
.fb-sw input{position:absolute;opacity:0;width:1px;height:1px}
.fb-sw i{position:relative;width:34px;height:20px;border-radius:99px;background:var(--bg3);border:1px solid var(--border);transition:background .15s}
.fb-sw i::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--text2);transition:transform .15s,background .15s}
.fb-sw input:checked+i{background:var(--accent);border-color:var(--accent)}
.fb-sw input:checked+i::after{transform:translateX(14px);background:#000}
.fb-sw input:focus-visible+i{outline:2px solid var(--accent);outline-offset:2px}
.fb-sw input:disabled+i{opacity:.4}
.fb-more{margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fb-more label{font-size:.7rem;font-weight:700;color:var(--text3);display:flex;flex-direction:column;gap:5px}
.fb-more .wide{grid-column:1/-1}
.fb-lock{font-size:.7rem;color:var(--text3)}
.fb-oe{display:flex;flex-wrap:wrap;gap:6px;padding:7px;border-radius:10px;border:1px solid var(--border);background:var(--bg)}
.fb-oe:focus-within{border-color:var(--accent)}
.fb-oc{display:inline-flex;align-items:center;gap:4px;padding:4px 4px 4px 11px;border-radius:99px;background:var(--accent);color:#000;font-size:.8rem;font-weight:700}
.fb-oc button{width:20px;height:20px;border-radius:50%;border:0;background:rgba(0,0,0,.18);color:#000;cursor:pointer;line-height:1;font-size:.9rem}
.fb-oi{flex:1 1 120px;min-width:0;border:0;background:transparent;color:var(--text);font-size:.85rem;outline:none;padding:4px;font-family:inherit}
.fb-types{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin-bottom:10px}
.fb-type{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 6px;border-radius:12px;border:1.5px solid var(--border);background:var(--bg2);color:var(--text2);font-family:inherit;font-size:.74rem;font-weight:700;cursor:pointer;transition:border-color .15s,background .15s}
.fb-type b{font-size:1.05rem;color:var(--text)}
.fb-type[aria-pressed="true"]{border-color:var(--accent);background:var(--bg3);color:var(--text)}
.fb-add{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.fb-chips{display:flex;gap:6px;flex-wrap:wrap}
.fb-chip{padding:6px 12px;border-radius:99px;border:1px dashed var(--border);background:transparent;color:var(--text2);font-size:.74rem;font-weight:700;cursor:pointer}
.fb-chip:hover{border-color:var(--accent);color:var(--accent)}
.fb-prev{position:sticky;top:10px;--rf-bg:var(--bg3);--rf-line:var(--border);--rf-text:var(--text);--rf-muted:var(--text2);--rf-bad:var(--red);--rf-focus:var(--accent)}
.fb-phone{border:1px solid var(--border);border-radius:22px;padding:16px 14px;background:var(--bg2);max-height:78vh;overflow:auto}
.fb-pphoto{display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:14px;color:var(--text2);font-size:.78rem}
.fb-pph{width:88px;height:88px;border-radius:50%;border:3px dashed var(--border);display:flex;align-items:center;justify-content:center;text-align:center;padding:8px;font-size:.7rem}
.fb-pgo{width:100%;padding:12px;border-radius:12px;border:0;background:linear-gradient(120deg,#f58220,#ff9a3d);color:#1a0f00;font-weight:800;margin-top:4px}
.fb-saved{font-size:.74rem;color:var(--text3)}
.fb-dirty{font-size:.74rem;color:var(--accent);font-weight:700}
@media (max-width:900px){.fb-grid{grid-template-columns:1fr}.fb-prev{position:static}.fb-more{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.fb *{transition:none!important}}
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
        {dirty && <span className="fb-dirty">Unsaved changes</span>}
        <button className="fb-btn danger" onClick={reset}>Standard form</button>
        <button className="fb-btn primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}</button>
      </div>

      {!fields ? <div className="fb-card">Loading…</div> : (
        <div className="fb-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <div className="fb-card">
              <h3>Fields</h3>
              <p className="fb-sub">Switch a field off to hide it. Tap More to add a hint or edit the choices.</p>
              <div className="fb-list">
                {fields.map((f, i) => (
                  <div key={f.key} className={`fb-field${f.enabled ? '' : ' off'}${open === f.key ? ' open' : ''}`}>
                    <div className="fb-row">
                      <div className="fb-mv">
                        <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">▲</button>
                        <button onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label="Move down">▼</button>
                      </div>
                      <input className="fb-in" value={f.label} maxLength={60} onChange={e => upd(f.key, { label: e.target.value })} aria-label="Field name" />
                      <span className="fb-tag">{f.type === 'photo' ? 'Photo' : (TYPES.find(t => t[0] === f.type)?.[1] || f.type)}</span>
                      <label className="fb-sw" title={f.locked ? 'Always asked' : ''}>
                        <input type="checkbox" checked={f.enabled} disabled={f.locked} onChange={e => upd(f.key, { enabled: e.target.checked, required: e.target.checked ? f.required : false })} /><i />Show
                      </label>
                      <label className="fb-sw">
                        <input type="checkbox" checked={f.required} disabled={f.locked || !f.enabled} onChange={e => upd(f.key, { required: e.target.checked })} /><i />Required
                      </label>
                      <button className="fb-btn sm" onClick={() => setOpen(open === f.key ? null : f.key)} aria-expanded={open === f.key}>{open === f.key ? 'Close' : 'More'}</button>
                    </div>
                    {f.locked && <div className="fb-lock" style={{ marginTop: 6 }}>The auction needs this one, so it is always shown and required. You can still rename it.</div>}
                    {open === f.key && (
                      <div className="fb-more">
                        {f.type !== 'photo' && (
                          <label>Hint inside the box<input className="fb-in" value={f.placeholder || ''} maxLength={80} onChange={e => upd(f.key, { placeholder: e.target.value })} /></label>
                        )}
                        <label className={f.type === 'photo' ? 'wide' : ''}>Small note under the box<input className="fb-in" value={f.help || ''} maxLength={200} onChange={e => upd(f.key, { help: e.target.value })} /></label>
                        {f.type === 'select' && !f.fixedOptions && (
                          <div className="wide">
                            <div style={{ fontSize: '.7rem', fontWeight: 700, color: 'var(--text3)', marginBottom: 5 }}>Choices (up to 6 short ones show as tap buttons, more show as a list)</div>
                            <OptionEditor value={f.options} onChange={o => upd(f.key, { options: o })} />
                          </div>
                        )}
                        {f.type === 'select' && f.fixedOptions && <div className="fb-lock wide">The choices of this field are fixed because the auction uses them.</div>}
                        {!f.builtin && (
                          <div className="wide"><button className="fb-btn danger sm" onClick={() => remove(f.key)}>Delete this field</button></div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="fb-card">
              <h3>Add a field</h3>
              <p className="fb-sub">Pick a type, name it, then add it. New fields are optional until you switch on Required.</p>
              <div className="fb-types">
                {TYPES.map(([v, l, g]) => (
                  <button key={v} type="button" className="fb-type" aria-pressed={newType === v} onClick={() => setNewType(v)}><b>{g}</b>{l}</button>
                ))}
              </div>
              <div className="fb-add">
                <input className="fb-in" placeholder="Name of the new field" value={newLabel} maxLength={60} onChange={e => setNewLabel(e.target.value)} onKeyDown={e => e.key === 'Enter' && add(newLabel, newType)} />
                <button className="fb-btn primary" onClick={() => add(newLabel, newType)}>Add field</button>
              </div>
              <div className="fb-sub" style={{ marginBottom: 6 }}>Or start from a ready-made one</div>
              <div className="fb-chips">
                {QUICK.map(q => <button key={q.label} className="fb-chip" onClick={() => add(q.label, q.type, q.options)}>+ {q.label}</button>)}
              </div>
              <p className="fb-saved" style={{ marginTop: 12 }}>Players' answers are saved with each registration and appear in the PDF report.</p>
            </div>
          </div>

          <div className="fb-prev">
            <div className="fb-card">
              <h3>What players will see</h3>
              <p className="fb-sub">Try it: this preview updates as you edit.</p>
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