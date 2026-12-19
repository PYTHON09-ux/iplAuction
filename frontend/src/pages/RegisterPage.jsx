import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import RegFieldInput, { FIELD_CSS } from '../components/RegFieldInput';
import { shrink } from '../utils/shrinkImage'
import UpdateDetails from '../components/UpdateDetails';


const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.rg,.rg *{box-sizing:border-box}
.rg{--disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI',sans-serif;--body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --bg:#060d24;--surface:#0d1a40;--surface2:#142456;--line:rgba(255,255,255,.12);--text:#eaf0fb;--muted:#9fb0d6;--bad:#f87171;--ok:#34d399;--orange:#f58220;
  min-height:100vh;min-height:100dvh;background:radial-gradient(120% 70% at 50% 0%,#1b3a9a,#060d24 68%);color:var(--text);font-family:var(--body);font-size:15px;-webkit-font-smoothing:antialiased;padding:20px 14px 48px}
@media (prefers-color-scheme:light){.rg{--bg:#eef2f9;--surface:#fff;--surface2:#f1f5fc;--line:rgba(11,27,77,.14);--text:#0b1b4d;--muted:#4d5f8a;--bad:#c81e3a;--ok:#0f9d6a;background:linear-gradient(180deg,#dfe8f8,#eef2f9 60%)}}
.rg-wrap{max-width:520px;margin:0 auto}
.rg-head{text-align:center;padding:6px 0 18px}
.rg-head img{max-width:min(260px,70%);max-height:96px;object-fit:contain;display:block;margin:0 auto 10px}
.rg-head h1{margin:0;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(2rem,9vw,3rem);line-height:1.2;overflow-wrap:anywhere}
.rg-head p{margin:6px 0 0;color:var(--muted);line-height:1.5}

/* live player card: fills in as the player types */
.rg-pc{position:relative;display:flex;align-items:center;gap:14px;padding:16px;margin-bottom:14px;border-radius:20px;border:1px solid var(--line);overflow:hidden;
  background:linear-gradient(135deg,var(--surface2),var(--surface));box-shadow:0 16px 44px rgba(0,0,0,.28)}
.rg-pc::after{content:"";position:absolute;inset:0 0 auto auto;width:6px;height:100%;background:var(--orange)}
.rg-pic{position:relative;flex:none;width:96px;height:96px;border-radius:50%;border:3px dashed var(--line);background:var(--bg);overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--muted);font-size:.72rem;text-align:center;padding:8px;line-height:1.3;transition:border-color .15s}
.rg-pic:hover,.rg-pic:focus-visible{border-color:var(--orange);outline:none}
.rg-pic.has{border-style:solid;border-color:var(--orange);padding:0}
.rg-pic img{width:100%;height:100%;object-fit:cover}
.rg-pc-info{min-width:0;flex:1;padding-right:10px}
.rg-pc-name{font-family:var(--disp);font-style:italic;font-weight:800;font-size:1.65rem;line-height:1.25;overflow-wrap:anywhere}
.rg-pc-name.empty{color:var(--muted);font-weight:700}
.rg-pc-meta{margin-top:4px;display:flex;flex-wrap:wrap;gap:6px}
.rg-pc-meta span{padding:3px 10px;border-radius:99px;background:var(--bg);border:1px solid var(--line);font-size:.76rem;font-weight:600;color:var(--text)}
.rg-pc-meta span.no{color:var(--orange);border-color:var(--orange)}
.rg-pick{margin-top:8px;padding:7px 13px;border-radius:99px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:inherit;font-size:.78rem;font-weight:600;cursor:pointer;min-height:36px}

.rg-card{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:20px 18px;box-shadow:0 16px 44px rgba(0,0,0,.28)}
.rg-prog{height:5px;border-radius:99px;background:var(--surface2);overflow:hidden;margin:0 0 6px}
.rg-prog>div{height:100%;background:var(--orange);border-radius:99px;transition:width .25s}
.rg-progtxt{font-size:.76rem;color:var(--muted);margin-bottom:16px}
.rg-go{width:100%;padding:15px;border-radius:14px;border:0;background:linear-gradient(120deg,var(--orange),#ff9a3d);color:#1a0f00;font-family:var(--body);font-weight:800;font-size:1.05rem;cursor:pointer;min-height:52px;margin-top:4px}
.rg-go:disabled{opacity:.6}
.rg-go:focus-visible{outline:3px solid var(--text);outline-offset:2px}
.rg-err{margin:0 0 14px;padding:11px 13px;border-radius:12px;background:rgba(248,113,113,.14);border:1px solid rgba(248,113,113,.35);color:var(--bad);font-size:.9rem;line-height:1.45}
.rg-done{text-align:center;padding:30px 10px}
.rg-tick{width:68px;height:68px;margin:0 auto;border-radius:50%;background:var(--ok);color:#06251a;display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:800}
.rg-done h2{margin:14px 0 6px;font-family:var(--disp);font-style:italic;font-size:2.1rem;line-height:1.25}
.rg-done p{margin:0 0 18px;color:var(--muted);line-height:1.55}
.rg-done .rg-pick{margin:0;padding:11px 20px;font-size:.9rem}
.rg-closed{text-align:center;padding:34px 12px}
.rg-closed h2{margin:8px 0;font-family:var(--disp);font-style:italic;font-size:1.9rem;line-height:1.3}
.rg-closed p{color:var(--muted);line-height:1.5;margin:0}
${FIELD_CSS}
`;



export default function RegisterPage({ token }) {
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [vals, setVals] = useState({});
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const fileRef = useRef(null);
  const [mode, setMode] = useState('new');

  useEffect(() => { document.title = 'Player registration'; }, []);

  const startValues = (fields) => Object.fromEntries((fields || []).filter(f => f.defaultValue).map(f => [f.key, f.defaultValue]));

  useEffect(() => {
    api.getRegisterInfo(token).then(r => {
      setInfo(r); setVals(startValues(r.fields));
      if (!r.enabled && r.updateEnabled) setMode('update');
    }).catch(e => setLoadErr(e.message));
  }, [token]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const set = (k, v) => setVals(x => ({ ...x, [k]: v }));

  const pick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const small = await shrink(f);
    setPhoto(small);
    setPreview(URL.createObjectURL(small));
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    const fields = info.fields;
    for (const f of fields) {
      if (f.type === 'photo') { if (f.required && !photo) return setErr(`Please add your ${f.label.toLowerCase()}`); continue; }
      const v = String(vals[f.key] ?? '').trim();
      if (f.required && !v) return setErr(`${f.label} is required`);
      if (v && f.key === 'mobile' && !/^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10))) return setErr('Enter a valid 10 digit mobile number');
      if (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return setErr(`Enter a valid ${f.label.toLowerCase()}`);
    }
    setBusy(true);
    try {
      const fd = new FormData();
      const custom = {};
      fields.forEach(f => {
        if (f.type === 'photo') return;
        const v = String(vals[f.key] ?? '').trim();
        if (f.builtin) fd.append(f.key, v); else custom[f.key] = v;
      });
      fd.append('answers', JSON.stringify(custom));
      if (photo) fd.append('image', photo);
      const r = await api.submitRegistration(token, fd);
      setDone(r.status);
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  };

  const again = () => { setVals(startValues(info?.fields)); setPhoto(null); setPreview(''); setDone(null); setErr(''); };

  const photoField = info?.fields?.find(f => f.type === 'photo');
  const inputs = (info?.fields || []).filter(f => f.type !== 'photo');
  const required = (info?.fields || []).filter(f => f.required);
  const filled = required.filter(f => (f.type === 'photo' ? !!photo : String(vals[f.key] ?? '').trim())).length;
  const pct = required.length ? Math.round((filled / required.length) * 100) : 0;

  let body;
  if (loadErr) {
    body = <div className="rg-card rg-closed"><h2>Link not valid</h2><p>{loadErr}. Ask the organiser for the current link.</p></div>;
  } else if (!info) {
    body = <div className="rg-card rg-closed"><p>Loading…</p></div>;
  } else if (!info.enabled && !info.updateEnabled) {
    body = <div className="rg-card rg-closed"> ...unchanged... </div>;
  } else if (mode === 'update' && info.updateEnabled) {
    body = <UpdateDetails token={token} />;
  } else if (done) {
    body = (
      <div className="rg-card rg-done">
        <div className="rg-tick">✓</div>
        <h2>You are registered</h2>
        <p>{done === 'Approved' ? 'You are now in the player list for the auction.' : 'The organiser will check your details and add you to the auction.'}</p>
        <button className="rg-pick" onClick={again}>Register another player</button>
      </div>
    );
  } else {
    const name = String(vals.name || '').trim();
    const meta = [vals.role, vals.battingStyle, vals.age && `Age ${vals.age}`].filter(Boolean);
    body = (
      <>
        <div className="rg-pc">
          {photoField && (
            <div>
              <div className={`rg-pic${preview ? ' has' : ''}`} role="button" tabIndex={0} aria-label="Add photo"
                onClick={() => fileRef.current?.click()} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}>
                {preview ? <img src={preview} alt="" /> : `Tap to add ${photoField.label.toLowerCase()}`}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={pick} hidden />
            </div>
          )}
          <div className="rg-pc-info">
            <div className={`rg-pc-name${name ? '' : ' empty'}`}>{name || 'Your name'}</div>
            <div className="rg-pc-meta">
              {meta.length ? meta.map(m => <span key={m}>{m}</span>) : <span>Your player card fills in as you type</span>}
              {vals.jerseyNumber ? <span className="no">#{vals.jerseyNumber}</span> : null}
            </div>
            {photoField && (
              <button type="button" className="rg-pick" onClick={() => fileRef.current?.click()}>
                {preview ? `Change ${photoField.label.toLowerCase()}` : `Add ${photoField.label.toLowerCase()}`}{photoField.required ? ' *' : ''}
              </button>
            )}
          </div>
        </div>

        <form className="rg-card" onSubmit={submit} noValidate>
          {required.length > 0 && (
            <>
              <div className="rg-prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>
              <div className="rg-progtxt">{filled} of {required.length} required details added</div>
            </>
          )}
          {err && <div className="rg-err" role="alert">{err}</div>}
          {inputs.map(f => <RegFieldInput key={f.key} field={f} value={vals[f.key]} onChange={v => set(f.key, v)} />)}
          <button className="rg-go" disabled={busy}>{busy ? 'Sending…' : 'Register'}</button>
        </form>
      </>
    );
  }

  return (
    <div className="rg">
      <style>{CSS}</style>
      <div className="rg-wrap">
        <div className="rg-head">
          {info?.event?.logo && <img src={info.event.logo} alt="" />}
          <h1>{info?.event?.name || 'Player registration'}</h1>
          <p>{info?.event?.season ? `Season ${info.event.season}. ` : ''}Register to play in the auction</p>
        </div>

      //Show a switch above body only when both modes are on:
        {info?.enabled && info?.updateEnabled && !done && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            {[['new', 'New registration'], ['update', 'Already in the list?']].map(([k, l]) => (
              <button key={k} type="button" className="rg-pick" style={{ flex: 1, marginTop: 0, background: mode === k ? 'var(--orange)' : 'var(--bg)', color: mode === k ? '#1a0f00' : 'var(--text)' }} onClick={() => setMode(k)}>{l}</button>
            ))}
          </div>
        )}

        {body}
      </div>
    </div>
  );
}