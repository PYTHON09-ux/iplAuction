import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';

const ROLES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];
const BOWLING = ['Right-Arm Fast', 'Right-Arm Medium', 'Right-Arm Spin', 'Left-Arm Fast', 'Left-Arm Medium', 'Left-Arm Spin', 'Does not bowl'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700;800&display=swap');
.rg,.rg *{box-sizing:border-box}
.rg{--disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI',sans-serif;--body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --bg:#060d24;--surface:#0d1a40;--surface2:#142456;--line:rgba(255,255,255,.12);--text:#eaf0fb;--muted:#9fb0d6;--bad:#f87171;--ok:#34d399;--orange:#f58220;
  min-height:100vh;min-height:100dvh;background:radial-gradient(120% 80% at 50% 0%,#17307f,#060d24 70%);color:var(--text);font-family:var(--body);font-size:15px;-webkit-font-smoothing:antialiased;padding:16px 14px 40px}
@media (prefers-color-scheme:light){.rg{--bg:#eef2f9;--surface:#fff;--surface2:#f1f5fc;--line:rgba(11,27,77,.14);--text:#0b1b4d;--muted:#4d5f8a;--bad:#c81e3a;--ok:#0f9d6a;background:linear-gradient(180deg,#dfe8f8,#eef2f9 60%)}}
.rg-wrap{max-width:520px;margin:0 auto}
.rg-head{text-align:center;padding:10px 0 18px}
.rg-head img{max-width:min(320px,86%);max-height:120px;object-fit:contain;display:block;margin:0 auto 10px}
.rg-head h1{margin:0;font-family:var(--disp);font-style:italic;font-weight:800;font-size:clamp(1.9rem,8vw,2.8rem);line-height:1.25;overflow-wrap:anywhere}
.rg-head p{margin:6px 0 0;color:var(--muted);line-height:1.5}
.rg-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.28)}
.rg-photo{display:flex;flex-direction:column;align-items:center;gap:10px;margin-bottom:16px}
.rg-ph{width:132px;height:132px;border-radius:50%;overflow:hidden;background:var(--surface2);border:3px dashed var(--line);display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:.8rem;text-align:center;padding:10px;cursor:pointer}
.rg-ph.has{border-style:solid;border-color:var(--orange);padding:0}
.rg-ph img{width:100%;height:100%;object-fit:cover}
.rg-pick{padding:9px 16px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);color:var(--text);font-weight:600;cursor:pointer;min-height:42px}
.rg-f{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.rg-f label{font-size:.82rem;font-weight:600;color:var(--muted)}
.rg-f input,.rg-f select{padding:12px 13px;border-radius:11px;border:1.5px solid var(--line);background:var(--surface2);color:var(--text);font-size:1rem;outline:none;min-height:46px;font-family:inherit;width:100%}
.rg-f input:focus,.rg-f select:focus{border-color:var(--orange)}
.rg-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.rg-hint{font-size:.76rem;color:var(--muted);line-height:1.5;margin-top:-6px;margin-bottom:14px}
.rg-go{width:100%;padding:15px;border-radius:12px;border:0;background:linear-gradient(120deg,var(--orange),#ff9a3d);color:#fff;font-weight:800;font-size:1.05rem;cursor:pointer;min-height:50px}
.rg-go:disabled{opacity:.6}
.rg-err{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:rgba(248,113,113,.14);color:var(--bad);font-size:.9rem;line-height:1.45}
.rg-done{text-align:center;padding:26px 8px}
.rg-done .big{font-size:3rem}
.rg-done h2{margin:10px 0 6px;font-family:var(--disp);font-style:italic;font-size:2rem;line-height:1.25}
.rg-done p{margin:0 0 16px;color:var(--muted);line-height:1.55}
.rg-closed{text-align:center;padding:30px 10px}
.rg-closed h2{margin:8px 0;font-family:var(--disp);font-style:italic;font-size:1.9rem;line-height:1.3}
.rg-closed p{color:var(--muted);line-height:1.55;margin:0}
@media (max-width:420px){.rg-row{grid-template-columns:1fr}}
`;

/* shrinks the photo before upload so a phone camera picture is not 8 MB */
async function shrink(file, max = 900) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
    return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
  } catch (e) { return file; }
}

const EMPTY = { name: '', mobile: '', email: '', role: '', battingStyle: 'Right-Hand', bowlingStyle: 'Right-Arm Fast', age: '', nationality: 'Indian', jerseyNumber: '' };

export default function RegisterPage({ token }) {
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => { document.title = 'Player registration'; }, []);

  useEffect(() => {
    api.getRegisterInfo(token).then(setInfo).catch(e => setLoadErr(e.message));
  }, [token]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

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
    if (!photo) return setErr('Please add your photo');
    if (!form.name.trim()) return setErr('Please enter your name');
    if (!/^[6-9]\d{9}$/.test(form.mobile.replace(/\D/g, '').slice(-10))) return setErr('Enter a valid 10 digit mobile number');
    if (!EMAIL_RE.test(form.email.trim())) return setErr('Enter a valid email address');
    if (!form.role) return setErr('Choose your playing role');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ ...form, email: form.email.trim() }).forEach(([k, v]) => fd.append(k, v));
      fd.append('image', photo);
      const r = await api.submitRegistration(token, fd);
      setDone(r.status);
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  };

  const again = () => { setForm(EMPTY); setPhoto(null); setPreview(''); setDone(null); setErr(''); };

  let body;
  if (loadErr) {
    body = <div className="rg-card rg-closed"><div style={{ fontSize: '2.4rem' }}>🔗</div><h2>Link not valid</h2><p>{loadErr}. Ask the organiser for the current link.</p></div>;
  } else if (!info) {
    body = <div className="rg-card rg-closed"><p>Loading…</p></div>;
  } else if (!info.enabled) {
    body = <div className="rg-card rg-closed"><div style={{ fontSize: '2.4rem' }}>⏸</div><h2>Registration is closed</h2><p>The organiser has switched registration off for now. Please check back later.</p></div>;
  } else if (done) {
    body = (
      <div className="rg-card rg-done">
        <div className="big">✅</div>
        <h2>You are registered</h2>
        <p>{done === 'Approved' ? 'You are now in the player list for the auction.' : 'The organiser will check your details and add you to the auction.'} A confirmation may be sent to your email.</p>
        <button className="rg-pick" onClick={again}>Register another player</button>
      </div>
    );
  } else {
    body = (
      <form className="rg-card" onSubmit={submit} noValidate>
        {err && <div className="rg-err">{err}</div>}

        <div className="rg-photo">
          <div className={`rg-ph${preview ? ' has' : ''}`} onClick={() => fileRef.current?.click()}>
            {preview ? <img src={preview} alt="" /> : 'Tap to add your photo'}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={pick} hidden />
          <button type="button" className="rg-pick" onClick={() => fileRef.current?.click()}>{preview ? 'Change photo' : 'Add photo'}</button>
        </div>

        <div className="rg-f"><label>Full name *</label><input value={form.name} onChange={e => set('name', e.target.value)} maxLength={60} autoComplete="name" /></div>
        <div className="rg-f"><label>Mobile number *</label><input value={form.mobile} onChange={e => set('mobile', e.target.value)} inputMode="numeric" maxLength={14} autoComplete="tel" placeholder="10 digit number" /></div>
        <div className="rg-f"><label>Email *</label><input type="email" value={form.email} onChange={e => set('email', e.target.value)} maxLength={120} autoComplete="email" inputMode="email" placeholder="you@example.com" /></div>
        <div className="rg-hint">Your mobile number and email are seen only by the organisers. They are never shown on the auction screen.</div>

        <div className="rg-f">
          <label>Playing role *</label>
          <select value={form.role} onChange={e => set('role', e.target.value)}>
            <option value="">Choose…</option>
            {ROLES.map(r => <option key={r}>{r}</option>)}
          </select>
        </div>

        <div className="rg-row">
          <div className="rg-f"><label>Batting</label>
            <select value={form.battingStyle} onChange={e => set('battingStyle', e.target.value)}><option>Right-Hand</option><option>Left-Hand</option></select>
          </div>
          <div className="rg-f"><label>Bowling</label>
            <select value={form.bowlingStyle} onChange={e => set('bowlingStyle', e.target.value)}>{BOWLING.map(b => <option key={b}>{b}</option>)}</select>
          </div>
        </div>

        <div className="rg-row">
          <div className="rg-f"><label>Age</label><input value={form.age} onChange={e => set('age', e.target.value)} inputMode="numeric" maxLength={2} /></div>
          <div className="rg-f"><label>Jersey number</label><input value={form.jerseyNumber} onChange={e => set('jerseyNumber', e.target.value)} inputMode="numeric" maxLength={3} placeholder="Optional" /></div>
        </div>

        <div className="rg-f"><label>Nationality</label><input value={form.nationality} onChange={e => set('nationality', e.target.value)} maxLength={30} /></div>

        <button className="rg-go" disabled={busy}>{busy ? 'Sending…' : 'Register'}</button>
      </form>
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
        {body}
      </div>
    </div>
  );
}