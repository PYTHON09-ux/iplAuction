import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';

const ROLES = [
  { v: 'Batsman', d: 'Specialist batter' },
  { v: 'Bowler', d: 'Specialist bowler' },
  { v: 'All-Rounder', d: 'Bats and bowls' },
  { v: 'Wicket-Keeper', d: 'Keeps wickets' },
];
const BOWLING = ['Right-Arm Fast', 'Right-Arm Medium', 'Right-Arm Spin', 'Left-Arm Fast', 'Left-Arm Medium', 'Left-Arm Spin', 'Does not bowl'];
const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];   // the server also sends its list as info.jerseySizes
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ORDER = ['photo', 'name', 'motherName', 'mobile', 'email', 'role', 'age'];

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@500;600;700&display=swap');
.rg,.rg *{box-sizing:border-box}
.rg{--disp:'Barlow Condensed','Noto Sans Devanagari','Nirmala UI',sans-serif;--body:'Inter','Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif;
  --page:#f3f5fa;--surface:#fff;--soft:#f6f8fc;--ink:#0b1b4d;--muted:#566790;--line:#dde4f1;--focus:#1e5bd8;--bad:#c81e3a;--badbg:#fdecef;--ok:#0f8a5f;--okbg:#e5f6ef;--cta:#f58220;--ctaink:#1a0f00;--shadow:0 10px 30px rgba(11,27,77,.10);
  min-height:100vh;min-height:100dvh;background:var(--page);color:var(--ink);font-family:var(--body);font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
@media (prefers-color-scheme:dark){.rg{--page:#050b20;--surface:#0e1b45;--soft:#13255a;--ink:#eaf0fb;--muted:#a3b3d9;--line:rgba(255,255,255,.14);--focus:#6ea0ff;--bad:#ff8a9c;--badbg:rgba(255,100,120,.12);--ok:#4ade9c;--okbg:rgba(52,211,153,.12);--shadow:0 14px 40px rgba(0,0,0,.45)}}
.rg-top{background:linear-gradient(135deg,#07102f,#0f2c7a 70%,#1b3fa8);color:#fff;padding:28px 16px 84px;text-align:center}
.rg-top img{display:block;margin:0 auto 12px;max-width:min(260px,80%);max-height:96px;object-fit:contain}
.rg-top h1{margin:0;font-family:var(--disp);font-weight:700;font-size:clamp(1.8rem,7vw,2.6rem);line-height:1.2;overflow-wrap:anywhere}
.rg-top p{margin:6px 0 0;color:rgba(255,255,255,.78);font-size:.92rem}
.rg-open{display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:4px 12px;border-radius:99px;background:rgba(255,255,255,.12);font-size:.8rem;font-weight:600}
.rg-open i{width:8px;height:8px;border-radius:50%;background:#4ade9c}
.rg-wrap{max-width:560px;margin:-56px auto 0;padding:0 14px 48px}
.rg-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:22px 18px}
.rg-sec{padding-bottom:22px;margin-bottom:22px;border-bottom:1px solid var(--line)}
.rg-sec h2{margin:0;font-size:1.05rem;font-weight:700}
.rg-sec>p{margin:2px 0 16px;color:var(--muted);font-size:.86rem}
.rg-f{margin-bottom:16px}
.rg-f>label,.rg-lbl{display:block;margin-bottom:6px;font-size:.86rem;font-weight:600}
.rg-f .req,.rg-lbl .req{color:var(--bad)}
.rg-f .opt{color:var(--muted);font-weight:500;font-size:.8rem;margin-left:6px}
.rg input,.rg select{width:100%;min-height:48px;padding:11px 13px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:16px;outline:none;transition:border-color .15s,box-shadow .15s}
.rg input::placeholder{color:var(--muted);opacity:.7}
.rg input:focus-visible,.rg select:focus-visible,.rg button:focus-visible{border-color:var(--focus);box-shadow:0 0 0 3px color-mix(in srgb,var(--focus) 28%,transparent);outline:none}
.rg-f.bad input,.rg-f.bad select{border-color:var(--bad)}
.rg-msg{margin-top:6px;font-size:.8rem;color:var(--muted)}
.rg-msg.err{color:var(--bad);font-weight:500}
.rg-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.rg-phone{display:flex}
.rg-phone span{display:flex;align-items:center;padding:0 12px;border:1.5px solid var(--line);border-right:0;border-radius:10px 0 0 10px;background:var(--soft);color:var(--muted);font-weight:600}
.rg-phone input{border-radius:0 10px 10px 0}
.rg-photo{display:flex;align-items:center;gap:16px}
.rg-ph{flex:none;width:96px;height:96px;border-radius:50%;border:2px dashed var(--line);background:var(--soft);overflow:hidden;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;color:var(--muted)}
.rg-ph.has{border:2px solid var(--cta)}
.rg-ph img{width:100%;height:100%;object-fit:cover}
.rg-f.bad .rg-ph{border-color:var(--bad)}
.rg-photo-side{min-width:0}
.rg-btn2{padding:9px 14px;min-height:42px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-weight:600;font-size:.9rem;cursor:pointer}
.rg-btn2:hover{background:var(--soft)}
.rg-roles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rg-role{text-align:left;padding:11px 12px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;cursor:pointer;min-height:58px}
.rg-role b{display:block;font-size:.92rem}
.rg-role span{font-size:.78rem;color:var(--muted)}
.rg-role[aria-checked=true]{border-color:var(--focus);background:color-mix(in srgb,var(--focus) 10%,var(--surface));box-shadow:inset 0 0 0 1px var(--focus)}
.rg-seg{display:grid;grid-template-columns:1fr 1fr;border:1.5px solid var(--line);border-radius:10px;overflow:hidden;min-height:48px}
.rg-seg button{border:0;background:var(--surface);color:var(--ink);font:inherit;font-weight:600;cursor:pointer;min-height:45px}
.rg-seg button+button{border-left:1.5px solid var(--line)}
.rg-seg button[aria-checked=true]{background:var(--focus);color:#fff}
.rg-alert{margin-bottom:16px;padding:12px 14px;border-radius:10px;background:var(--badbg);color:var(--bad);font-weight:500;font-size:.9rem}
.rg-go{width:100%;min-height:52px;border:0;border-radius:12px;background:var(--cta);color:var(--ctaink);font:inherit;font-size:1.02rem;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px}
.rg-go:hover:not(:disabled){filter:brightness(1.05)}
.rg-go:disabled{opacity:.7;cursor:progress}
.rg-spin{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(26,15,0,.25);border-top-color:var(--ctaink);animation:rgSpin .7s linear infinite}
@keyframes rgSpin{to{transform:rotate(360deg)}}
.rg-fine{margin:12px 0 0;text-align:center;color:var(--muted);font-size:.78rem}
.rg-state{text-align:center;padding:34px 12px}
.rg-ico{width:64px;height:64px;border-radius:50%;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;font-size:1.8rem;font-weight:700;background:var(--soft);color:var(--muted)}
.rg-ico.ok{background:var(--okbg);color:var(--ok)}
.rg-state h2{margin:0 0 6px;font-family:var(--disp);font-size:1.9rem;line-height:1.2}
.rg-state p{margin:0 auto 18px;max-width:380px;color:var(--muted)}
.rg-sum{display:flex;align-items:center;gap:12px;text-align:left;margin:0 auto 18px;max-width:380px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--soft)}
.rg-sum .av{flex:none;width:52px;height:52px;border-radius:50%;overflow:hidden;background:var(--line)}
.rg-sum img{width:100%;height:100%;object-fit:cover}
.rg-sum b{display:block}
.rg-sum span{font-size:.84rem;color:var(--muted)}
.rg-sk{height:16px;border-radius:8px;background:var(--soft);margin:12px 0;animation:rgPulse 1.2s ease-in-out infinite}
@keyframes rgPulse{50%{opacity:.5}}
@media (max-width:420px){.rg-two{grid-template-columns:1fr}.rg-photo{flex-direction:column;text-align:center}}
@media (prefers-reduced-motion:reduce){.rg-spin,.rg-sk{animation:none}.rg *{transition:none!important}}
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

const EMPTY = { name: '', motherName: '', mobile: '', email: '', role: '', battingStyle: 'Right-Hand', bowlingStyle: 'Right-Arm Fast', age: '', nationality: 'Indian', jerseyNumber: '', jerseySize: '' };

function validate(f, photo) {
  const e = {};
  if (!photo) e.photo = 'Add a clear photo of yourself';
  if (!f.name.trim()) e.name = 'Enter your full name';
  if (f.motherName.trim().length < 2) e.motherName = "Enter your mother's name";
  if (!/^[6-9]\d{9}$/.test(f.mobile)) e.mobile = 'Enter a valid 10 digit mobile number';
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address, for example name@gmail.com';
  if (!f.role) e.role = 'Choose your playing role';
  if (f.age && (Number(f.age) < 8 || Number(f.age) > 70)) e.age = 'Age must be between 8 and 70';
  return e;
}

function Field({ id, label, required, hint, error, children }) {
  return (
    <div className={`rg-f${error ? ' bad' : ''}`}>
      <label htmlFor={id}>{label}{required ? <span className="req" aria-hidden="true"> *</span> : <span className="opt">optional</span>}</label>
      {children}
      {error ? <div className="rg-msg err" id={`${id}-m`} role="alert">{error}</div> : hint ? <div className="rg-msg" id={`${id}-m`}>{hint}</div> : null}
    </div>
  );
}

export default function RegisterPage({ token }) {
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const [summary, setSummary] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => { document.title = 'Player registration'; }, []);
  useEffect(() => {
    api.getRegisterInfo(token)
      .then(i => { setInfo(i); if (i?.event?.name) document.title = `${i.event.name} | Player registration`; })
      .catch(e => setLoadErr(e.message));
  }, [token]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const sizes = info?.jerseySizes?.length ? info.jerseySizes : DEFAULT_SIZES;
  const errors = validate(form, photo);
  const show = (k) => ((submitted || touched[k]) ? errors[k] : '');
  const blur = (k) => () => setTouched(t => ({ ...t, [k]: true }));
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const digits = (k, max) => (e) => set(k, e.target.value.replace(/\D/g, '').slice(0, max));

  const setMobile = (e) => {
    let d = e.target.value.replace(/\D/g, '');
    if (d.length > 10) d = d.replace(/^(91|0)/, '');
    set('mobile', d.slice(0, 10));
  };

  const pick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const small = await shrink(f);
    setPhoto(small);
    setPreview(URL.createObjectURL(small));
    setTouched(t => ({ ...t, photo: true }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setSubmitted(true);
    const first = ORDER.find(k => errors[k]);
    if (first) {
      const el = document.getElementById(`f-${first === 'motherName' ? 'mother' : first}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus?.({ preventScroll: true });
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ ...form, name: form.name.trim(), motherName: form.motherName.trim(), email: form.email.trim() }).forEach(([k, v]) => fd.append(k, v));
      fd.append('image', photo);
      const r = await api.submitRegistration(token, fd);
      setSummary({ name: form.name.trim(), role: form.role, email: form.email.trim(), photo: preview, batting: form.battingStyle, bowling: form.bowlingStyle });
      setDone(r.status);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e2) {
      setErr(e2.message || 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  };

  const again = () => { setForm(EMPTY); setPhoto(null); setPreview(''); setTouched({}); setSubmitted(false); setDone(null); setSummary(null); setErr(''); };

  let body;
  if (loadErr) {
    body = (
      <div className="rg-card rg-state">
        <div className="rg-ico">!</div>
        <h2>This link is not valid</h2>
        <p>{loadErr}. Ask the organiser to send you the current registration link.</p>
      </div>
    );
  } else if (!info) {
    body = (
      <div className="rg-card" aria-busy="true" aria-label="Loading">
        <div className="rg-sk" style={{ width: '40%' }} /><div className="rg-sk" /><div className="rg-sk" /><div className="rg-sk" style={{ width: '70%' }} />
      </div>
    );
  } else if (!info.enabled) {
    body = (
      <div className="rg-card rg-state">
        <div className="rg-ico">II</div>
        <h2>Registration is closed</h2>
        <p>The organiser has paused registration for now. Please check back later or contact them for the next opening.</p>
      </div>
    );
  } else if (done) {
    body = (
      <div className="rg-card rg-state">
        <div className="rg-ico ok">✓</div>
        <h2>{done === 'Approved' ? 'You are in the player list' : 'Registration submitted'}</h2>
        <p>
          {done === 'Approved' ? 'You will appear in the auction. Good luck!' : 'The organiser will review your details and add you to the auction.'}
          {summary?.email ? ` A confirmation may be sent to ${summary.email}.` : ''}
        </p>
        {summary && (
          <div className="rg-sum">
            <div className="av">{summary.photo && <img src={summary.photo} alt="" />}</div>
            <div>
              <b>{summary.name}</b>
              <span>{summary.role}, {summary.batting}{summary.bowling !== 'Does not bowl' ? `, ${summary.bowling}` : ''}</span>
            </div>
          </div>
        )}
        <button type="button" className="rg-btn2" onClick={again}>Register another player</button>
      </div>
    );
  } else {
    body = (
      <form className="rg-card" onSubmit={submit} noValidate>
        {err && <div className="rg-alert" role="alert">{err}</div>}

        <section className="rg-sec">
          <h2>Your photo</h2>
          <p>Team owners see this during the auction.</p>
          <div className={`rg-f${show('photo') ? ' bad' : ''}`} style={{ marginBottom: 0 }}>
            <div className="rg-photo">
              <button type="button" id="f-photo" className={`rg-ph${preview ? ' has' : ''}`} onClick={() => fileRef.current?.click()} aria-label={preview ? 'Change photo' : 'Add photo'}>
                {preview
                  ? <img src={preview} alt="Your photo" />
                  : <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>}
              </button>
              <input ref={fileRef} type="file" accept="image/*" onChange={pick} hidden />
              <div className="rg-photo-side">
                <button type="button" className="rg-btn2" onClick={() => fileRef.current?.click()}>{preview ? 'Change photo' : 'Upload photo'}</button>
                {show('photo')
                  ? <div className="rg-msg err" role="alert">{errors.photo}</div>
                  : <div className="rg-msg">A clear, front facing photo works best.</div>}
              </div>
            </div>
          </div>
        </section>

        <section className="rg-sec">
          <h2>Personal and contact details</h2>
          <p>Only the organisers can see these. They are never shown on the auction screen.</p>
          <Field id="f-name" label="Full name" required error={show('name')}>
            <input id="f-name" value={form.name} onChange={e => set('name', e.target.value)} onBlur={blur('name')} maxLength={60} autoComplete="name" aria-invalid={!!show('name')} aria-describedby="f-name-m" />
          </Field>
          <Field id="f-mother" label="Mother's name" required error={show('motherName')}>
            <input id="f-mother" value={form.motherName} onChange={e => set('motherName', e.target.value)} onBlur={blur('motherName')} maxLength={60} autoComplete="off" aria-invalid={!!show('motherName')} aria-describedby="f-mother-m" />
          </Field>
          <Field id="f-mobile" label="Mobile number" required error={show('mobile')}>
            <div className="rg-phone">
              <span aria-hidden="true">+91</span>
              <input id="f-mobile" value={form.mobile} onChange={setMobile} onBlur={blur('mobile')} inputMode="numeric" autoComplete="tel-national" placeholder="10 digit number" aria-invalid={!!show('mobile')} aria-describedby="f-mobile-m" />
            </div>
          </Field>
          <Field id="f-email" label="Email" required error={show('email')} hint="Your registration updates are sent here.">
            <input id="f-email" type="email" value={form.email} onChange={e => set('email', e.target.value)} onBlur={blur('email')} maxLength={120} autoComplete="email" inputMode="email" placeholder="name@example.com" aria-invalid={!!show('email')} aria-describedby="f-email-m" />
          </Field>
        </section>

        <section className="rg-sec" style={{ borderBottom: 0, marginBottom: 0, paddingBottom: 0 }}>
          <h2>Playing details</h2>
          <p>Help team owners understand how you play.</p>

          <div className={`rg-f${show('role') ? ' bad' : ''}`}>
            <span className="rg-lbl" id="role-l">Playing role <span className="req" aria-hidden="true">*</span></span>
            <div className="rg-roles" id="f-role" role="radiogroup" aria-labelledby="role-l" tabIndex={-1}>
              {ROLES.map(r => (
                <button type="button" key={r.v} role="radio" aria-checked={form.role === r.v} className="rg-role" onClick={() => { set('role', r.v); setTouched(t => ({ ...t, role: true })); }}>
                  <b>{r.v}</b><span>{r.d}</span>
                </button>
              ))}
            </div>
            {show('role') && <div className="rg-msg err" role="alert">{errors.role}</div>}
          </div>

          <div className="rg-two">
            <div className="rg-f">
              <span className="rg-lbl" id="bat-l">Batting hand</span>
              <div className="rg-seg" role="radiogroup" aria-labelledby="bat-l">
                {['Right-Hand', 'Left-Hand'].map(b => (
                  <button type="button" key={b} role="radio" aria-checked={form.battingStyle === b} onClick={() => set('battingStyle', b)}>{b.replace('-Hand', '')}</button>
                ))}
              </div>
            </div>
            <Field id="f-bowl" label="Bowling style">
              <select id="f-bowl" value={form.bowlingStyle} onChange={e => set('bowlingStyle', e.target.value)}>
                {BOWLING.map(b => <option key={b}>{b}</option>)}
              </select>
            </Field>
          </div>

          <div className="rg-two">
            <Field id="f-age" label="Age" error={show('age')}>
              <input id="f-age" value={form.age} onChange={digits('age', 2)} onBlur={blur('age')} inputMode="numeric" aria-invalid={!!show('age')} aria-describedby="f-age-m" />
            </Field>
            <Field id="f-jersey" label="Jersey number">
              <input id="f-jersey" value={form.jerseyNumber} onChange={digits('jerseyNumber', 3)} inputMode="numeric" />
            </Field>
          </div>

          <div className="rg-two">
            <Field id="f-size" label="Jersey size">
              <select id="f-size" value={form.jerseySize} onChange={e => set('jerseySize', e.target.value)}>
                <option value="">Select size</option>
                {sizes.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field id="f-nat" label="Nationality">
              <input id="f-nat" value={form.nationality} onChange={e => set('nationality', e.target.value)} maxLength={30} />
            </Field>
          </div>
        </section>

        <button className="rg-go" disabled={busy}>
          {busy && <span className="rg-spin" aria-hidden="true" />}
          {busy ? 'Submitting' : 'Submit registration'}
        </button>
        <p className="rg-fine">Fields marked * are required.</p>
      </form>
    );
  }

  return (
    <div className="rg">
      <style>{CSS}</style>
      <header className="rg-top">
        {info?.event?.logo && <img src={info.event.logo} alt="" />}
        <h1>{info?.event?.name || 'Player registration'}</h1>
        <p>{info?.event?.season ? `Season ${info.event.season}. ` : ''}Player registration</p>
        {info?.enabled && !done && <span className="rg-open"><i />Registration open</span>}
      </header>
      <main className="rg-wrap">{body}</main>
    </div>
  );
}