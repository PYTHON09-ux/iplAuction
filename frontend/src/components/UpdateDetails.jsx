import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import RegFieldInput from './RegFieldInput';
import { shrink } from '../utils/shrinkImage';
import { Icon } from '../pages/RegisterPage';

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

export default function UpdateDetails({ token }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);     // null = nothing searched, nothing shown
  const [detail, setDetail] = useState(null);
  const [vals, setVals] = useState({});
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);           // { name, imageUrl }
  const fileRef = useRef(null);

  useEffect(() => {
    if (detail) return;
    if (q.replace(/\s/g, '').length < 3) { setResults(null); return; }
    const id = setTimeout(() => api.findPlayer(token, q.trim()).then(r => { setResults(r); setErr(''); }).catch(e => setErr(e.message)), 350);
    return () => clearTimeout(id);
  }, [q, token, detail]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const load = async (id) => {
    const d = await api.getPlayerForUpdate(token, id);
    setDetail({ ...d, id }); setVals(d.values); setPhoto(null); setPreview('');
    return d;
  };
  const choose = async (id) => { setErr(''); try { await load(id); } catch (e) { setErr(e.message); } };
  const back = () => { setDetail(null); setResults(null); setQ(''); setDone(null); setErr(''); };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) return setErr('Please choose a photo (JPG or PNG)');
    try { const small = await shrink(f); setPhoto(small); setPreview(URL.createObjectURL(small)); setErr(''); }
    catch { setErr('That photo could not be read. Please try another one'); }
  };

  const save = async () => {
    setErr(''); setBusy(true);
    try {
      const fd = new FormData();
      const custom = {};
      detail.fields.forEach(f => {
        if (f.type === 'photo' || detail.locked.includes(f.key)) return;
        const v = String(vals[f.key] ?? '').trim();
        if (f.builtin) fd.append(f.key, v); else custom[f.key] = v;
      });
      fd.append('answers', JSON.stringify(custom));
      if (photo) fd.append('image', photo);
      await api.savePlayerUpdate(token, detail.id, fd);
      const d = await load(detail.id);            // reload so locks and photo are current
      setDone({ name: d.player.name, imageUrl: d.player.imageUrl });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  /* step 1: find the player */
  if (!detail) {
    return (
      <div className="rg-card" style={{ paddingBottom: 18 }}>
        <h2 className="rg-sec">Find your name</h2>
        <RegFieldInput field={{ key: 'q', label: 'Player name', type: 'text', placeholder: 'Start typing your name', help: 'Type at least 3 letters. The spelling does not have to be exact.' }} value={q} onChange={setQ} />
        {err && <div className="rg-err" role="alert">{err}</div>}
        {results && results.length === 0 && (
          <p className="rf-hint">No matching player found. Please check the spelling or try a different part of your name. If you still cannot find it, contact the organiser.</p>
        )}
        {results && results.map(p => (
          <button key={p._id} type="button" className="rg-pick" style={{ display: 'flex', width: '100%', justifyContent: 'space-between', marginBottom: 8 }} onClick={() => choose(p._id)}>
            <span>{p.name}</span><span style={{ color: 'var(--muted)' }}>{p.role}</span>
          </button>
        ))}
      </div>
    );
  }

  /* step 3: saved */
  if (done) {
    return (
      <div className="rg-state" role="status">
        <div className="rg-ic ok"><Icon name="check" /></div>
        <h2>Details updated</h2>
        <p>Thank you, {done.name.split(' ')[0]}. Your details have been saved to the player list.</p>
        <div className="rg-minicard">
          <div className="av">{done.imageUrl ? <img src={done.imageUrl} alt="" /> : initials(done.name)}</div>
          <div style={{ minWidth: 0 }}><b>{done.name}</b><span>Profile updated</span></div>
          <span className="rg-pill">Saved</span>
        </div>
        <p className="small">No further action is needed.</p>
        <div className="rg-actions">
          <button className="rg-pick" onClick={() => setDone(null)}>Edit again</button>
          <button className="rg-pick ghost" onClick={back}>Update another player</button>
        </div>
      </div>
    );
  }

  /* step 2: fill the allowed fields */
  const photoField = detail.fields.find(f => f.type === 'photo');
  const photoLocked = photoField && detail.locked.includes(photoField.key);
  const inputs = detail.fields.filter(f => f.type !== 'photo');
  const shownPhoto = preview || detail.player.imageUrl;
  const nothing = inputs.length === 0 && !photoField;

  return (
    <>
      <div className="rg-pc">
        <div>
          <div className={`rg-pic${shownPhoto ? ' has' : ''}`} role="button" tabIndex={0}
            onClick={() => !photoLocked && photoField && fileRef.current?.click()}>
            {shownPhoto ? <img src={shownPhoto} alt="" /> : <><Icon name="camera" />No photo yet</>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={onFile} hidden />
        </div>
        <div className="rg-pc-info">
          <div className="rg-pc-name">{detail.player.name}</div>
          <div className="rg-pcbtns">
            {photoField && !photoLocked && (
              <button type="button" className="rg-pick" onClick={() => fileRef.current?.click()}>{shownPhoto ? 'Replace photo' : 'Upload photo'}</button>
            )}
            <button type="button" className="rg-pick ghost" onClick={back}>Not you?</button>
          </div>
        </div>
      </div>

      <div className="rg-card">
        <h2 className="rg-sec">Complete your details</h2>
        {nothing && <p className="rf-hint">There is nothing to fill in right now. Please contact the organiser if you need to change something.</p>}
        {err && <div className="rg-err" role="alert">{err}</div>}
        {inputs.map(f => (
          <RegFieldInput key={f.key} field={f} value={vals[f.key]} disabled={detail.locked.includes(f.key)} onChange={v => setVals(x => ({ ...x, [f.key]: v }))} />
        ))}
        <div className="rg-bar">
          <button className="rg-go" onClick={save} disabled={busy || nothing}>
            {busy ? <><span className="rg-spin" aria-hidden="true" /> Saving…</> : 'Save details'}
          </button>
        </div>
      </div>
      <p className="rg-foot">Fields that are already filled in may be locked by the organiser.</p>
    </>
  );
}