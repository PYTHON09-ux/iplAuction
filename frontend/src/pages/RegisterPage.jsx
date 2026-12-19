import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import RegFieldInput, { FIELD_CSS } from '../components/RegFieldInput';
import { shrink } from '../utils/shrinkImage';
import UpdateDetails from '../components/UpdateDetails';

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.rg,.rg *{box-sizing:border-box}
.rg{--disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI',sans-serif;--body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --bg:#060d24;--surface:#0d1a40;--surface2:#142456;--line:rgba(255,255,255,.12);--text:#eaf0fb;--muted:#9fb0d6;--bad:#f87171;--ok:#34d399;--orange:#f58220;--orange2:#ff9a3d;
  min-height:100vh;min-height:100dvh;background:radial-gradient(120% 70% at 50% 0%,#1b3a9a,#060d24 68%);color:var(--text);font-family:var(--body);font-size:15px;-webkit-font-smoothing:antialiased;padding:22px 14px 40px}
@media (prefers-color-scheme:light){.rg{--bg:#eef2f9;--surface:#fff;--surface2:#f1f5fc;--line:rgba(11,27,77,.14);--text:#0b1b4d;--muted:#4d5f8a;--bad:#c81e3a;--ok:#0f9d6a;background:linear-gradient(180deg,#dfe8f8,#eef2f9 60%)}}
.rg-wrap{max-width:540px;margin:0 auto}

/* header */
.rg-head{text-align:center;padding:4px 0 18px}
.rg-head img{max-width:min(240px,66%);max-height:88px;object-fit:contain;display:block;margin:0 auto 10px}
.rg-head h1{margin:0;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(2rem,9vw,2.9rem);line-height:1.15;overflow-wrap:anywhere}
.rg-head p{margin:6px 0 0;color:var(--muted);line-height:1.5}
.rg-chip{display:inline-flex;align-items:center;gap:6px;margin-top:10px;padding:5px 12px;border-radius:99px;background:var(--surface);border:1px solid var(--line);font-size:.76rem;font-weight:600;color:var(--muted)}

/* switch between new registration and update */
.rg-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;margin-bottom:14px;border-radius:14px;background:var(--surface);border:1px solid var(--line)}
.rg-seg button{min-height:44px;border:0;border-radius:10px;background:transparent;color:var(--muted);font:inherit;font-weight:700;font-size:.86rem;cursor:pointer;transition:background .15s,color .15s}
.rg-seg button[aria-selected="true"]{background:linear-gradient(120deg,var(--orange),var(--orange2));color:#1a0f00}
.rg-seg button:focus-visible{outline:3px solid var(--text);outline-offset:2px}

/* live player card */
.rg-pc{position:relative;display:flex;align-items:center;gap:16px;padding:16px 18px 16px 16px;margin-bottom:14px;border-radius:22px;border:1px solid var(--line);overflow:hidden;
  background:linear-gradient(135deg,var(--surface2),var(--surface));box-shadow:0 16px 44px rgba(0,0,0,.28)}
.rg-pc::after{content:"";position:absolute;inset:0 0 auto auto;width:6px;height:100%;background:linear-gradient(var(--orange),var(--orange2))}
.rg-pic{position:relative;flex:none;width:104px;height:104px;border-radius:50%;border:3px dashed var(--line);background:var(--bg);overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;color:var(--muted);font-size:.72rem;font-weight:600;text-align:center;padding:8px;line-height:1.25;transition:border-color .15s,transform .15s}
.rg-pic svg{width:26px;height:26px;opacity:.85}
.rg-pic:hover,.rg-pic:focus-visible{border-color:var(--orange);outline:none}
.rg-pic:active{transform:scale(.97)}
.rg-pic.has{border-style:solid;border-color:var(--orange);padding:0}
.rg-pic.bad{border-color:var(--bad)}
.rg-pic img{width:100%;height:100%;object-fit:cover}
.rg-spin{width:22px;height:22px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--orange);animation:rgspin .8s linear infinite}
@keyframes rgspin{to{transform:rotate(360deg)}}
.rg-pc-info{min-width:0;flex:1;padding-right:8px}
.rg-pc-name{font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.7rem;line-height:1.2;overflow-wrap:anywhere}
.rg-pc-name.empty{color:var(--muted);font-weight:700}
.rg-pc-meta{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}
.rg-pc-meta span{padding:3px 10px;border-radius:99px;background:var(--bg);border:1px solid var(--line);font-size:.76rem;font-weight:600;color:var(--text)}
.rg-pc-meta span.hint{color:var(--muted);font-weight:500}
.rg-pc-meta span.no{color:var(--orange);border-color:var(--orange)}
.rg-pcbtns{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap}
.rg-pick{padding:8px 14px;border-radius:99px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:inherit;font-size:.8rem;font-weight:600;cursor:pointer;min-height:40px}
.rg-pick:focus-visible{outline:3px solid var(--text);outline-offset:2px}
.rg-pick.ghost{background:transparent;color:var(--muted)}
.rg-photoerr{margin-top:8px;color:var(--bad);font-size:.8rem;line-height:1.4}

/* form card */
.rg-card{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:20px 18px 0;box-shadow:0 16px 44px rgba(0,0,0,.28)}
.rg-note{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px;padding:10px 12px;border-radius:12px;background:rgba(52,211,153,.1);border:1px solid rgba(52,211,153,.3);font-size:.82rem;line-height:1.4}
.rg-note button{background:none;border:0;padding:6px 4px;min-height:36px;color:var(--text);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}
.rg-err{margin:0 0 14px;padding:11px 13px;border-radius:12px;background:rgba(248,113,113,.14);border:1px solid rgba(248,113,113,.35);color:var(--bad);font-size:.9rem;line-height:1.45;font-weight:600}
.rg-fw{scroll-margin-top:16px}
.rg-fw.bad :is(input,select,textarea){border-color:var(--bad)!important;box-shadow:0 0 0 3px rgba(248,113,113,.18)}
.rg-ferr{margin:-6px 0 12px;color:var(--bad);font-size:.8rem;line-height:1.4;font-weight:600}

/* sticky submit bar */
.rg-bar{position:sticky;bottom:0;z-index:5;margin:8px -18px 0;padding:12px 18px calc(14px + env(safe-area-inset-bottom));
  background:var(--surface);border-top:1px solid var(--line);border-radius:0 0 22px 22px;box-shadow:0 -10px 24px rgba(0,0,0,.18)}
.rg-prog{height:5px;border-radius:99px;background:var(--surface2);overflow:hidden;margin:0 0 6px}
.rg-prog>div{height:100%;background:linear-gradient(90deg,var(--orange),var(--orange2));border-radius:99px;transition:width .25s}
.rg-progtxt{font-size:.76rem;color:var(--muted);margin-bottom:10px;display:flex;justify-content:space-between;gap:8px}
.rg-go{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:15px;border-radius:14px;border:0;background:linear-gradient(120deg,var(--orange),var(--orange2));color:#1a0f00;font-family:var(--body);font-weight:800;font-size:1.05rem;cursor:pointer;min-height:52px}
.rg-go:disabled{opacity:.65;cursor:progress}
.rg-go:focus-visible{outline:3px solid var(--text);outline-offset:2px}
.rg-go .rg-spin{border-color:rgba(26,15,0,.25);border-top-color:#1a0f00;width:18px;height:18px;border-width:2.5px}
.rg-foot{margin:16px 0 0;text-align:center;color:var(--muted);font-size:.78rem;line-height:1.5}

/* states */
.rg-done{background:var(--surface);border:1px solid var(--line);border-radius:22px;text-align:center;padding:30px 18px;box-shadow:0 16px 44px rgba(0,0,0,.28)}
.rg-tick{width:72px;height:72px;margin:0 auto;border-radius:50%;background:var(--ok);color:#06251a;display:flex;align-items:center;justify-content:center;font-size:2.2rem;font-weight:800;animation:rgpop .35s ease-out}
@keyframes rgpop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
.rg-done h2{margin:14px 0 6px;font-family:var(--disp);font-style:italic;font-size:2.1rem;line-height:1.2;outline:none}
.rg-done p{margin:0 auto 16px;max-width:360px;color:var(--muted);line-height:1.55}
.rg-minicard{display:flex;align-items:center;gap:12px;text-align:left;margin:0 auto 18px;max-width:360px;padding:12px;border-radius:16px;background:var(--bg);border:1px solid var(--line)}
.rg-minicard .av{flex:none;width:54px;height:54px;border-radius:50%;overflow:hidden;background:var(--surface2);display:flex;align-items:center;justify-content:center;font-weight:800;border:2px solid var(--orange)}
.rg-minicard .av img{width:100%;height:100%;object-fit:cover}
.rg-minicard b{display:block;font-family:var(--disp);font-style:italic;font-size:1.3rem;line-height:1.2;overflow-wrap:anywhere}
.rg-minicard span{color:var(--muted);font-size:.8rem}
.rg-closed{background:var(--surface);border:1px solid var(--line);border-radius:22px;text-align:center;padding:34px 18px}
.rg-closed .ic{font-size:2rem}
.rg-closed h2{margin:8px 0;font-family:var(--disp);font-style:italic;font-size:1.9rem;line-height:1.25}
.rg-closed p{color:var(--muted);line-height:1.55;margin:0 0 14px}
.rg-skel{display:flex;flex-direction:column;gap:12px}
.rg-skel i{display:block;border-radius:16px;background:linear-gradient(90deg,var(--surface),var(--surface2),var(--surface));background-size:200% 100%;animation:rgsh 1.2s linear infinite}
@keyframes rgsh{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.rg *{animation:none!important;transition:none!important}}
@media (max-width:380px){.rg-pc{flex-direction:column;text-align:center}.rg-pc-meta{justify-content:center}.rg-pcbtns{justify-content:center}}
${FIELD_CSS}
.rg input,.rg select,.rg textarea{font-size:16px}
`;

const draftKey = (t) => `rg_draft_${t}`;
const readDraft = (t) => { try { return JSON.parse(localStorage.getItem(draftKey(t)) || 'null'); } catch { return null; } };
const writeDraft = (t, v) => { try { if (v) localStorage.setItem(draftKey(t), JSON.stringify(v)); else localStorage.removeItem(draftKey(t)); } catch { /* private mode: no draft */ } };
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CameraIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.5" />
  </svg>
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

  // keep what has been typed, so a refresh, a call or a dropped connection never loses it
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
    e.target.value = '';                                   // lets the same photo be chosen again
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
      setBanner(keys.length === 1 ? 'One detail needs your attention' : `${keys.length} details need your attention`);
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
      setBanner(e2.status === undefined ? 'No internet connection. Your details are saved on this phone, please try again.' : e2.message);
      setTimeout(() => bannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    } finally { setBusy(false); }
  };

  const reset = () => { setVals(startValues(info?.fields)); setPhoto(null); setPreview(''); setErrors({}); setBanner(''); setRestored(false); writeDraft(token, null); };
  const again = () => { reset(); setDone(null); };

  const inputs = (info?.fields || []).filter(f => f.type !== 'photo');
  const required = (info?.fields || []).filter(f => f.required);
  const filled = required.filter(f => (f.type === 'photo' ? !!photo : String(vals[f.key] ?? '').trim())).length;
  const pct = required.length ? Math.round((filled / required.length) * 100) : 0;

  let body;
  if (loadErr) {
    body = (
      <div className="rg-closed" role="alert">
        <div className="ic" aria-hidden="true">🔗</div>
        <h2>We could not open this form</h2>
        <p>{loadErr}. Check your internet connection, or ask the organiser for the current link.</p>
        <button className="rg-pick" onClick={() => setAttempt(a => a + 1)}>Try again</button>
      </div>
    );
  } else if (!info) {
    body = <div className="rg-skel" aria-busy="true" aria-label="Loading"><i style={{ height: 132 }} /><i style={{ height: 340 }} /></div>;
  } else if (!info.enabled && !info.updateEnabled) {
    body = (
      <div className="rg-closed">
        <div className="ic" aria-hidden="true">⏸</div>
        <h2>Registration is closed</h2>
        <p>The organiser is not taking new registrations right now. Please contact them if you think this is a mistake.</p>
      </div>
    );
  } else if (mode === 'update' && info.updateEnabled) {
    body = <UpdateDetails token={token} />;
  } else if (done) {
    body = (
      <div className="rg-done" role="status">
        <div className="rg-tick" aria-hidden="true">✓</div>
        <h2 ref={doneRef} tabIndex={-1}>{done.status === 'Approved' ? 'You are in!' : 'You are registered'}</h2>
        <p>{done.status === 'Approved'
          ? 'You are now in the player list for the auction. Good luck!'
          : 'The organiser will check your details and add you to the auction. You do not need to do anything else.'}</p>
        {done.name && (
          <div className="rg-minicard">
            <div className="av">{done.preview ? <img src={done.preview} alt="" /> : initials(done.name)}</div>
            <div style={{ minWidth: 0 }}><b>{done.name}</b>{done.role && <span>{done.role}</span>}</div>
          </div>
        )}
        <button className="rg-pick" onClick={again}>Register another player</button>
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
                  : <><CameraIcon />Add {photoField.label.toLowerCase()}</>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={pick} hidden />
            </div>
          )}
          <div className="rg-pc-info">
            <div className={`rg-pc-name${name ? '' : ' empty'}`}>{name || 'Your name'}</div>
            <div className="rg-pc-meta">
              {meta.length ? meta.map(m => <span key={m}>{m}</span>) : <span className="hint">Your player card fills in as you type</span>}
              {vals.jerseyNumber ? <span className="no">#{vals.jerseyNumber}</span> : null}
            </div>
            {photoField && (
              <div className="rg-pcbtns">
                <button type="button" className="rg-pick" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                  {preview ? `Change ${photoField.label.toLowerCase()}` : `Add ${photoField.label.toLowerCase()}`}{photoField.required && !preview ? ' *' : ''}
                </button>
                {preview && <button type="button" className="rg-pick ghost" onClick={removePhoto}>Remove</button>}
              </div>
            )}
            {photoErr && <div className="rg-photoerr" role="alert">{photoErr}</div>}
          </div>
        </div>

        <form className="rg-card" onSubmit={submit} noValidate>
          {restored && (
            <div className="rg-note">
              <span>We restored the details you had started typing.</span>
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
                <div className="rg-prog" role="progressbar" aria-label="Required details added" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>
                <div className="rg-progtxt"><span>{filled} of {required.length} required details added</span><span>{pct}%</span></div>
              </>
            )}
            <button className="rg-go" disabled={busy || photoBusy}>
              {busy ? <><span className="rg-spin" aria-hidden="true" /> Sending…</> : 'Register'}
            </button>
          </div>
        </form>
        <p className="rg-foot">Fields marked * are required. Having trouble? Ask the organiser who shared this link.</p>
      </>
    );
  }

  return (
    <div className="rg">
      <style>{STYLES}</style>
      <div className="rg-wrap">
        <div className="rg-head">
          {info?.event?.logo && <img src={info.event.logo} alt="" />}
          <h1>{info?.event?.name || 'Player registration'}</h1>
          <p>{info?.event?.season ? `Season ${info.event.season}. ` : ''}Register to play in the auction</p>
          {info && info.enabled && !done && mode === 'new' && <span className="rg-chip">⏱ Takes about a minute</span>}
        </div>

        {/* shown only when both new registrations and updates are switched on */}
        {info?.enabled && info?.updateEnabled && !done && (
          <div className="rg-seg" role="tablist" aria-label="Registration type">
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