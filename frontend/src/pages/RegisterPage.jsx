import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import RegFieldInput, { FIELD_CSS } from '../components/RegFieldInput';
import { shrink } from '../utils/shrinkImage';
import UpdateDetails from '../components/UpdateDetails';

export const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700&display=swap');
.rg,.rg *{box-sizing:border-box}
.rg{--font:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --bg:#f3f5f8;--surface:#fff;--surface2:#f8fafc;--line:#dbe1e9;--text:#0f1b2d;--muted:#5b6b7f;
  --accent:#1e3a5f;--accent-h:#16304f;--on-accent:#fff;--gold:#b08a3c;
  --bad:#b42318;--bad-bg:#fdecea;--ok:#067647;--ok-bg:#e6f4ec;--hero:#14243b;
  --shadow:0 1px 2px rgba(15,27,45,.06),0 8px 24px rgba(15,27,45,.06);
  --rf-focus:var(--accent);
  min-height:100vh;min-height:100dvh;background:var(--bg);color:var(--text);font-family:var(--font);font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
@media (prefers-color-scheme:dark){.rg{--bg:#0c1118;--surface:#141b25;--surface2:#1a2330;--line:#263243;--text:#e6ebf2;--muted:#94a3b8;
  --accent:#8fb3e3;--accent-h:#a9c4ec;--on-accent:#0b1320;--gold:#d2ad5f;--bad:#f28b82;--bad-bg:rgba(242,139,130,.12);--ok:#5fd29b;--ok-bg:rgba(95,210,155,.12);--hero:#0a121d;--shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.35)}}

/* header band */
.rg-hero{background:var(--hero);color:#fff;padding:30px 16px 72px;text-align:center;border-bottom:3px solid var(--gold)}
.rg-hero img{max-width:min(200px,60%);max-height:72px;object-fit:contain;display:block;margin:0 auto 12px}
.rg-eyebrow{font-size:.72rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.65)}
.rg-hero h1{margin:6px 0 0;font-size:clamp(1.5rem,6vw,2rem);font-weight:700;line-height:1.25;letter-spacing:-.01em;overflow-wrap:anywhere}
.rg-hero p{margin:6px auto 0;max-width:420px;color:rgba(255,255,255,.72);font-size:.92rem}
.rg-wrap{max-width:540px;margin:-48px auto 0;padding:0 14px 40px;position:relative}

/* mode switch */
.rg-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;margin-bottom:14px;border-radius:12px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow)}
.rg-seg button{min-height:42px;border:0;border-radius:9px;background:transparent;color:var(--muted);font:inherit;font-weight:600;font-size:.86rem;cursor:pointer;transition:background .15s,color .15s}
.rg-seg button[aria-selected="true"]{background:var(--accent);color:var(--on-accent)}
.rg-seg button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

/* player card */
.rg-pc{position:relative;display:flex;align-items:center;gap:16px;padding:16px 16px 16px 20px;margin-bottom:14px;border-radius:14px;border:1px solid var(--line);background:var(--surface);box-shadow:var(--shadow);overflow:hidden}
.rg-pc::before{content:"";position:absolute;inset:0 auto 0 0;width:4px;background:var(--accent)}
.rg-pic{flex:none;width:92px;height:92px;border-radius:50%;border:2px dashed var(--line);background:var(--surface2);overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;color:var(--muted);font-size:.7rem;font-weight:600;text-align:center;padding:8px;line-height:1.25;transition:border-color .15s}
.rg-pic svg{width:24px;height:24px}
.rg-pic:hover,.rg-pic:focus-visible{border-color:var(--accent);outline:none}
.rg-pic.has{border-style:solid;border-color:var(--accent);padding:0}
.rg-pic.bad{border-color:var(--bad)}
.rg-pic img{width:100%;height:100%;object-fit:cover}
.rg-spin{width:20px;height:20px;border-radius:50%;border:2.5px solid var(--line);border-top-color:var(--accent);animation:rgspin .8s linear infinite}
@keyframes rgspin{to{transform:rotate(360deg)}}
.rg-pc-info{min-width:0;flex:1}
.rg-pc-name{font-size:1.25rem;font-weight:700;line-height:1.3;letter-spacing:-.01em;overflow-wrap:anywhere}
.rg-pc-name.empty{color:var(--muted);font-weight:500}
.rg-pc-meta{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}
.rg-pc-meta span{padding:2px 10px;border-radius:6px;background:var(--surface2);border:1px solid var(--line);font-size:.75rem;font-weight:600}
.rg-pc-meta span.hint{color:var(--muted);font-weight:500;background:none;border:0;padding-left:0}
.rg-pc-meta span.no{color:var(--accent);border-color:var(--accent)}
.rg-pcbtns{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap}
.rg-pick{padding:8px 14px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--text);font:inherit;font-size:.82rem;font-weight:600;cursor:pointer;min-height:40px}
.rg-pick:hover{border-color:var(--accent)}
.rg-pick:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.rg-pick.ghost{background:transparent;color:var(--muted)}
.rg-pick.solid{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.rg-pick.solid:hover{background:var(--accent-h)}
.rg-photoerr{margin-top:8px;color:var(--bad);font-size:.8rem}

/* form card */
.rg-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:20px 18px 0;box-shadow:var(--shadow)}
.rg-sec{margin:0 0 14px;font-size:.95rem;font-weight:700}
.rg-note{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px;padding:10px 12px;border-radius:10px;background:var(--surface2);border:1px solid var(--line);font-size:.82rem}
.rg-note button{background:none;border:0;padding:6px 4px;min-height:36px;color:var(--accent);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}
.rg-err{margin:0 0 14px;padding:11px 13px;border-radius:10px;background:var(--bad-bg);border:1px solid var(--bad);color:var(--bad);font-size:.88rem;font-weight:600}
.rg-fw{scroll-margin-top:16px}
.rg-fw.bad :is(input,select,textarea){border-color:var(--bad)!important;box-shadow:0 0 0 3px var(--bad-bg)}
.rg-ferr{margin:-6px 0 12px;color:var(--bad);font-size:.8rem;font-weight:600}

/* submit bar */
.rg-bar{position:sticky;bottom:0;z-index:5;margin:8px -18px 0;padding:12px 18px calc(14px + env(safe-area-inset-bottom));background:var(--surface);border-top:1px solid var(--line);border-radius:0 0 14px 14px}
.rg-prog{height:4px;border-radius:99px;background:var(--line);overflow:hidden;margin:0 0 6px}
.rg-prog>div{height:100%;background:var(--accent);border-radius:99px;transition:width .25s}
.rg-progtxt{font-size:.75rem;color:var(--muted);margin-bottom:10px;display:flex;justify-content:space-between;gap:8px}
.rg-go{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:14px;border-radius:10px;border:0;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:700;font-size:1rem;cursor:pointer;min-height:50px}
.rg-go:hover{background:var(--accent-h)}
.rg-go:disabled{opacity:.6;cursor:progress}
.rg-go:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.rg-go .rg-spin{border-color:rgba(128,128,128,.35);border-top-color:var(--on-accent);width:18px;height:18px}
.rg-foot{margin:16px 0 0;text-align:center;color:var(--muted);font-size:.78rem}

/* status screens (done, closed, error) */
.rg-state{background:var(--surface);border:1px solid var(--line);border-radius:14px;text-align:center;padding:32px 22px;box-shadow:var(--shadow)}
.rg-ic{width:56px;height:56px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center}
.rg-ic svg{width:28px;height:28px}
.rg-ic.ok{background:var(--ok-bg);color:var(--ok)}
.rg-ic.mute{background:var(--surface2);color:var(--muted);border:1px solid var(--line)}
.rg-ic.bad{background:var(--bad-bg);color:var(--bad)}
.rg-state h2{margin:0 0 8px;font-size:1.35rem;font-weight:700;letter-spacing:-.01em;outline:none}
.rg-state p{margin:0 auto 12px;max-width:380px;color:var(--muted);font-size:.92rem}
.rg-state p.small{font-size:.82rem}
.rg-minicard{display:flex;align-items:center;gap:12px;text-align:left;margin:18px auto;max-width:380px;padding:12px;border-radius:12px;background:var(--surface2);border:1px solid var(--line)}
.rg-minicard .av{flex:none;width:48px;height:48px;border-radius:50%;overflow:hidden;background:var(--line);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:.9rem}
.rg-minicard .av img{width:100%;height:100%;object-fit:cover}
.rg-minicard b{display:block;font-size:1rem;overflow-wrap:anywhere}
.rg-minicard span{color:var(--muted);font-size:.8rem}
.rg-pill{margin-left:auto;flex:none;padding:3px 10px;border-radius:99px;font-size:.72rem;font-weight:700;background:var(--ok-bg);color:var(--ok)}
.rg-pill.wait{background:var(--surface);color:var(--muted);border:1px solid var(--line)}
.rg-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px}
.rg-skel{display:flex;flex-direction:column;gap:12px}
.rg-skel i{display:block;border-radius:14px;background:linear-gradient(90deg,var(--surface),var(--surface2),var(--surface));background-size:200% 100%;animation:rgsh 1.2s linear infinite}
@keyframes rgsh{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.rg *{animation:none!important;transition:none!important}}
@media (max-width:380px){.rg-pc{flex-direction:column;text-align:center}.rg-pc-meta,.rg-pcbtns{justify-content:center}}
${FIELD_CSS}
.rg .rf-chip[aria-checked="true"]{color:var(--on-accent)}
.rg .rf-f input,.rg .rf-f select,.rg .rf-f textarea{font-size:16px;border-radius:10px;border-width:1px}
.rg .rf-f>label,.rg .rf-f>.rf-lbl{font-size:.82rem}
`;

const draftKey = (t) => `rg_draft_${t}`;
const readDraft = (t) => { try { return JSON.parse(localStorage.getItem(draftKey(t)) || 'null'); } catch { return null; } };
const writeDraft = (t, v) => { try { if (v) localStorage.setItem(draftKey(t), JSON.stringify(v)); else localStorage.removeItem(draftKey(t)); } catch { /* private mode */ } };
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PATHS = {
  camera: <><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.5" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
};
export const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

export default function RegisterPage({ token }) {
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [vals, setVals] = useState({});
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [done, setDone] = useState(null);          // { status, name, role, preview }
  const [restored, setRestored] = useState(false);
  const [mode, setMode] = useState('new');
  const fileRef = useRef(null);
  const doneRef = useRef(null);
  const bannerRef = useRef(null);

  const startValues = (fields) => Object.fromEntries((fields || []).filter(f => f.defaultValue).map(f => [f.key, f.defaultValue]));

  useEffect(() => { document.title = info?.event?.name ? `${info.event.name} · Player registration` : 'Player registration'; }, [info]);

  useEffect(() => {
    setLoadErr(''); setInfo(null);
    api.getRegisterInfo(token).then(r => {
      const base = startValues(r.fields);
      const keys = new Set((r.fields || []).filter(f => f.type !== 'photo').map(f => f.key));
      const draft = readDraft(token);
      const saved = draft ? Object.fromEntries(Object.entries(draft).filter(([k, v]) => keys.has(k) && String(v ?? '').trim())) : {};
      setInfo(r);
      setVals({ ...base, ...saved });
      setRestored(Object.keys(saved).length > 0);
      if (!r.enabled && r.updateEnabled) setMode('update');
    }).catch(e => setLoadErr(e.message || 'Could not load the form'));
  }, [token, attempt]);

  useEffect(() => {
    if (!info || done) return;
    const id = setTimeout(() => {
      const has = Object.values(vals).some(v => String(v ?? '').trim());
      writeDraft(token, has ? vals : null);
    }, 400);
    return () => clearTimeout(id);
  }, [vals, info, done, token]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { if (done) { window.scrollTo({ top: 0, behavior: 'smooth' }); doneRef.current?.focus({ preventScroll: true }); } }, [done]);

  const set = (k, v) => {
    setVals(x => ({ ...x, [k]: v }));
    setErrors(e => { if (!e[k]) return e; const { [k]: _gone, ...rest } = e; return rest; });
    setBanner('');
  };

  const photoField = info?.fields?.find(f => f.type === 'photo');

  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { setErrors(x => ({ ...x, [photoField?.key || 'photo']: 'Please choose a photo (JPG or PNG)' })); return; }
    setPhotoBusy(true);
    try {
      const small = await shrink(f);
      setPhoto(small);
      setPreview(URL.createObjectURL(small));
      setErrors(x => { const { [photoField?.key || 'photo']: _g, ...rest } = x; return rest; });
    } catch {
      setErrors(x => ({ ...x, [photoField?.key || 'photo']: 'That photo could not be read. Please try another one' }));
    } finally { setPhotoBusy(false); }
  };
  const removePhoto = () => { setPhoto(null); setPreview(''); };

  const validate = () => {
    const out = {};
    for (const f of info.fields) {
      if (f.type === 'photo') { if (f.required && !photo) out[f.key] = `Please add your ${f.label.toLowerCase()}`; continue; }
      const v = String(vals[f.key] ?? '').trim();
      if (f.required && !v) { out[f.key] = `${f.label} is required`; continue; }
      if (v && f.key === 'mobile' && !/^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10))) out[f.key] = 'Enter a valid 10 digit mobile number';
      else if (v && f.type === 'email' && !EMAIL.test(v)) out[f.key] = `Enter a valid ${f.label.toLowerCase()}`;
    }
    return out;
  };

  const goTo = (key) => {
    const el = document.querySelector(`[data-fkey="${String(key).replace(/"/g, '\\"')}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => el.querySelector('input,select,textarea,[role="button"]')?.focus({ preventScroll: true }), 350);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy || photoBusy) return;
    const found = validate();
    setErrors(found);
    const keys = Object.keys(found);
    if (keys.length) {
      setBanner(keys.length === 1 ? 'Please review the highlighted field before submitting.' : `Please review the ${keys.length} highlighted fields before submitting.`);
      const first = info.fields.find(f => found[f.key]);
      goTo(first?.key || keys[0]);
      return;
    }
    setBanner('');
    setBusy(true);
    try {
      const fd = new FormData();
      const custom = {};
      info.fields.forEach(f => {
        if (f.type === 'photo') return;
        const v = String(vals[f.key] ?? '').trim();
        if (f.builtin) fd.append(f.key, v); else custom[f.key] = v;
      });
      fd.append('answers', JSON.stringify(custom));
      if (photo) fd.append('image', photo);
      const r = await api.submitRegistration(token, fd);
      writeDraft(token, null);
      setDone({ status: r.status, name: String(vals.name || '').trim(), role: vals.role || '', preview });
    } catch (e2) {
      setBanner(e2.status === undefined ? 'We could not reach the server. Your details are saved on this device. Please check your connection and try again.' : e2.message);
      setTimeout(() => bannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    } finally { setBusy(false); }
  };

  const reset = () => { setVals(startValues(info?.fields)); setPhoto(null); setPreview(''); setErrors({}); setBanner(''); setRestored(false); writeDraft(token, null); };
  const again = () => { reset(); setDone(null); };

  const inputs = (info?.fields || []).filter(f => f.type !== 'photo');
  const required = (info?.fields || []).filter(f => f.required);
  const filled = required.filter(f => (f.type === 'photo' ? !!photo : String(vals[f.key] ?? '').trim())).length;
  const pct = required.length ? Math.round((filled / required.length) * 100) : 0;
  const updating = !!info && mode === 'update' && info.updateEnabled;
  const closed = !!info && !info.enabled && !info.updateEnabled;

  let body;
  if (loadErr) {
    body = (
      <div className="rg-state" role="alert">
        <div className="rg-ic bad"><Icon name="link" /></div>
        <h2>This page could not be opened</h2>
        <p>{loadErr}. Please check your internet connection and try again. If the problem continues, ask the organiser for the current link.</p>
        <div className="rg-actions"><button className="rg-pick solid" onClick={() => setAttempt(a => a + 1)}>Try again</button></div>
      </div>
    );
  } else if (!info) {
    body = <div className="rg-skel" aria-busy="true" aria-label="Loading"><i style={{ height: 124 }} /><i style={{ height: 340 }} /></div>;
  } else if (closed) {
    body = (
      <div className="rg-state">
        <div className="rg-ic mute"><Icon name="lock" /></div>
        <h2>Registration is closed</h2>
        <p>Player registration for this auction is not open at the moment, and new submissions are not being accepted.</p>
        <p className="small">If you have already submitted your details, no further action is needed. For any questions, please contact the organiser who shared this link.</p>
      </div>
    );
  } else if (updating) {
    body = <UpdateDetails token={token} />;
  } else if (done) {
    const approved = done.status === 'Approved';
    const first = done.name.split(' ')[0];
    body = (
      <div className="rg-state" role="status">
        <div className="rg-ic ok"><Icon name="check" /></div>
        <h2 ref={doneRef} tabIndex={-1}>{approved ? 'Registration confirmed' : 'Registration received'}</h2>
        <p>{approved
          ? `Thank you${first ? `, ${first}` : ''}. You have been added to the player list for this auction.`
          : `Thank you${first ? `, ${first}` : ''}. Your details have been submitted and are awaiting review by the organiser. You will be added to the player list once they are approved.`}</p>
        {done.name && (
          <div className="rg-minicard">
            <div className="av">{done.preview ? <img src={done.preview} alt="" /> : initials(done.name)}</div>
            <div style={{ minWidth: 0 }}><b>{done.name}</b>{done.role && <span>{done.role}</span>}</div>
            <span className={`rg-pill${approved ? '' : ' wait'}`}>{approved ? 'Confirmed' : 'Under review'}</span>
          </div>
        )}
        <p className="small">{approved ? 'No further action is needed.' : 'No further action is needed from you at this stage.'}</p>
        <div className="rg-actions"><button className="rg-pick" onClick={again}>Register another player</button></div>
      </div>
    );
  } else {
    const name = String(vals.name || '').trim();
    const meta = [vals.role, vals.battingStyle, vals.age && `Age ${vals.age}`].filter(Boolean);
    const photoErr = photoField && errors[photoField.key];
    body = (
      <>
        <div className="rg-pc" data-fkey={photoField?.key}>
          {photoField && (
            <div>
              <div className={`rg-pic${preview ? ' has' : ''}${photoErr ? ' bad' : ''}`} role="button" tabIndex={0}
                aria-label={preview ? `Change ${photoField.label.toLowerCase()}` : `Add ${photoField.label.toLowerCase()}`}
                onClick={() => fileRef.current?.click()} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fileRef.current?.click())}>
                {photoBusy ? <div className="rg-spin" aria-label="Preparing photo" />
                  : preview ? <img src={preview} alt="Your photo" />
                  : <><Icon name="camera" />Add {photoField.label.toLowerCase()}</>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={pick} hidden />
            </div>
          )}
          <div className="rg-pc-info">
            <div className={`rg-pc-name${name ? '' : ' empty'}`}>{name || 'Player name'}</div>
            <div className="rg-pc-meta">
              {meta.length ? meta.map(m => <span key={m}>{m}</span>) : <span className="hint">Your player card updates as you fill in the form</span>}
              {vals.jerseyNumber ? <span className="no">#{vals.jerseyNumber}</span> : null}
            </div>
            {photoField && (
              <div className="rg-pcbtns">
                <button type="button" className="rg-pick" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                  {preview ? `Change ${photoField.label.toLowerCase()}` : `Upload ${photoField.label.toLowerCase()}`}{photoField.required && !preview ? ' *' : ''}
                </button>
                {preview && <button type="button" className="rg-pick ghost" onClick={removePhoto}>Remove</button>}
              </div>
            )}
            {photoErr && <div className="rg-photoerr" role="alert">{photoErr}</div>}
          </div>
        </div>

        <form className="rg-card" onSubmit={submit} noValidate>
          <h2 className="rg-sec">Player details</h2>
          {restored && (
            <div className="rg-note">
              <span>We restored the details you had started entering.</span>
              <button type="button" onClick={reset}>Start over</button>
            </div>
          )}
          {banner && <div className="rg-err" role="alert" ref={bannerRef}>{banner}</div>}
          {inputs.map(f => (
            <div key={f.key} data-fkey={f.key} className={`rg-fw${errors[f.key] ? ' bad' : ''}`}>
              <RegFieldInput field={f} value={vals[f.key]} onChange={v => set(f.key, v)} />
              {errors[f.key] && <div className="rg-ferr" role="alert">{errors[f.key]}</div>}
            </div>
          ))}
          <div className="rg-bar">
            {required.length > 0 && (
              <>
                <div className="rg-prog" role="progressbar" aria-label="Required details completed" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>
                <div className="rg-progtxt"><span>{filled} of {required.length} required details completed</span><span>{pct}%</span></div>
              </>
            )}
            <button className="rg-go" disabled={busy || photoBusy}>
              {busy ? <><span className="rg-spin" aria-hidden="true" /> Submitting…</> : 'Submit registration'}
            </button>
          </div>
        </form>
        <p className="rg-foot">Fields marked * are required. Your contact details are visible only to the organisers.</p>
      </>
    );
  }

  const eyebrow = updating ? 'Player profile update' : 'Player registration';
  const sub = closed || loadErr ? '' : updating
    ? 'Find your name in the player list and complete your profile.'
    : `${info?.event?.season ? `Season ${info.event.season} · ` : ''}Register to be included in the player auction.`;

  return (
    <div className="rg">
      <style>{STYLES}</style>
      <header className="rg-hero">
        {info?.event?.logo && <img src={info.event.logo} alt="" />}
        <div className="rg-eyebrow">{eyebrow}</div>
        <h1>{info?.event?.name || 'Player registration'}</h1>
        {sub && <p>{sub}</p>}
      </header>
      <div className="rg-wrap">
        {info?.enabled && info?.updateEnabled && !done && (
          <div className="rg-seg" role="tablist" aria-label="Choose an option">
            {[['new', 'New registration'], ['update', 'Already in the list?']].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)}>{l}</button>
            ))}
          </div>
        )}
        {body}
      </div>
    </div>
  );
}