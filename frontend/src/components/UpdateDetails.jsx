import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import RegFieldInput from './RegFieldInput';
import { shrink } from '../utils/shrinkImage';

export default function UpdateDetails({ token }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);     // null = nothing searched, nothing shown
  const [detail, setDetail] = useState(null);
  const [vals, setVals] = useState({});
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (detail) return;
    if (q.replace(/\s/g, '').length < 3) { setResults(null); return; }
    const id = setTimeout(() => api.findPlayer(token, q.trim()).then(setResults).catch(e => setErr(e.message)), 350);
    return () => clearTimeout(id);
  }, [q, token, detail]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const choose = async (id) => {
    setErr('');
    try {
      const d = await api.getPlayerForUpdate(token, id);
      setDetail({ ...d, id }); setVals(d.values); setPhoto(null); setPreview('');
    } catch (e) { setErr(e.message); }
  };
  const back = () => { setDetail(null); setResults(null); setQ(''); setDone(false); setErr(''); };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const small = await shrink(f);
    setPhoto(small); setPreview(URL.createObjectURL(small));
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
      await choose(detail.id);     // reload so locks and photo are current
      setDone(true);
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  if (!detail) {
    return (
      <div className="rg-card">
        <RegFieldInput field={{ key: 'q', label: 'Find your name', type: 'text', help: "Spelling doesn't have to be exact." }} value={q} onChange={setQ} />
        {err && <div className="rg-err" role="alert">{err}</div>}
        {results && results.length === 0 && <p className="rf-hint">No match found. Try another spelling, or ask the organiser.</p>}
        {results && results.map(p => (
          <button key={p._id} type="button" className="rg-pick" style={{ display: 'flex', width: '100%', justifyContent: 'space-between', marginBottom: 8 }} onClick={() => choose(p._id)}>
            <span>{p.name}</span><span style={{ color: 'var(--muted)' }}>{p.role}</span>
          </button>
        ))}
      </div>
    );
  }

  const photoField = detail.fields.find(f => f.type === 'photo');
  const photoLocked = photoField && detail.locked.includes(photoField.key);
  const inputs = detail.fields.filter(f => f.type !== 'photo');
  const shownPhoto = preview || detail.player.imageUrl;

  return (
    <>
      <div className="rg-pc">
        <div>
          <div className={`rg-pic${shownPhoto ? ' has' : ''}`} role="button" tabIndex={0} onClick={() => !photoLocked && photoField && fileRef.current?.click()}>
            {shownPhoto ? <img src={shownPhoto} alt="" /> : 'No photo yet'}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={onFile} hidden />
        </div>
        <div className="rg-pc-info">
          <div className="rg-pc-name">{detail.player.name}</div>
          {photoField && !photoLocked && (
            <button type="button" className="rg-pick" onClick={() => fileRef.current?.click()}>
              {shownPhoto ? 'Replace photo' : 'Add photo'}
            </button>
          )}
          <button type="button" className="rg-pick" style={{ marginLeft: 6 }} onClick={back}>Not me</button>
        </div>
      </div>
      <div className="rg-card">
        {inputs.length === 0 && !photoField && <p className="rf-hint">Nothing to fill in right now.</p>}
        {err && <div className="rg-err" role="alert">{err}</div>}
        {done && <p style={{ color: 'var(--ok)', fontWeight: 600 }}>Saved. Thank you!</p>}
        {inputs.map(f => (
          <RegFieldInput key={f.key} field={f} value={vals[f.key]} disabled={detail.locked.includes(f.key)} onChange={v => setVals(x => ({ ...x, [f.key]: v }))} />
        ))}
        <button className="rg-go" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </>
  );
}