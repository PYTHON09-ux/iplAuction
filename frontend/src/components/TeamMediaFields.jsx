import { useEffect, useRef, useState } from 'react';
import { shrink } from '../utils/shrinkImage';

/* Owner photo + icon player (name and photo) for the team form. Everything here is optional.
 *
 * Controlled by the form that embeds it:
 *   <TeamMediaFields team={team} values={media} onChange={setMedia} />
 * `media` ends up as { iconPlayerName, ownerFile, iconFile, removeOwner, removeIcon } and is handed to onSave. */

const box = { border: '1px solid var(--border)', borderRadius: 12, padding: 12, background: 'var(--bg2, transparent)' };
const lab = { fontSize: '0.72rem', fontWeight: 700, color: 'var(--text2)', display: 'block', marginBottom: 6 };
const btn = { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 8, padding: '8px 12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', minHeight: 40 };
const MAX_MB = 8;

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

/* shrink() may hand back a Blob; the upload code needs a File */
const asFile = (blob, name) => (blob instanceof File ? blob : new File([blob], name, { type: blob.type || 'image/jpeg' }));

function Slot({ title, hint, shape, existingUrl, file, removed, onPick, onRemove, fallback, error }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const shown = preview || (!removed ? existingUrl : '');
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { onPick(null, 'Please choose an image (JPG or PNG)'); return; }
    if (f.size > MAX_MB * 1024 * 1024) { onPick(null, `Image is too large (max ${MAX_MB} MB)`); return; }
    setBusy(true);
    try { onPick(asFile(await shrink(f), f.name), ''); }
    catch { onPick(null, 'That image could not be read. Try another one'); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <button type="button" onClick={() => ref.current?.click()} aria-label={`${shown ? 'Change' : 'Add'} ${title.toLowerCase()}`}
        style={{ flex: 'none', width: 72, height: 72, borderRadius: shape === 'square' ? 12 : '50%', overflow: 'hidden', border: '1px dashed var(--border)', background: 'var(--bg3)', color: 'var(--text3)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
        {busy ? '…' : shown ? <img src={shown} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (fallback ? initials(fallback) || '+' : '+')}
      </button>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{title}</div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text3)', margin: '2px 0 8px' }}>{hint}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" style={btn} onClick={() => ref.current?.click()}>{shown ? 'Change' : 'Upload'}</button>
          {shown && <button type="button" style={{ ...btn, color: 'var(--red)' }} onClick={onRemove}>Remove</button>}
        </div>
        {error && <div role="alert" style={{ color: 'var(--red)', fontSize: '0.74rem', marginTop: 6 }}>{error}</div>}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );
}

export default function TeamMediaFields({ team, values = {}, onChange }) {
  const [errs, setErrs] = useState({});
  const set = (patch) => onChange({ ...values, ...patch });
  const iconName = values.iconPlayerName ?? team?.iconPlayerName ?? '';

  return (
    <fieldset style={{ ...box, margin: '14px 0 0' }}>
      <legend style={{ fontSize: '0.78rem', fontWeight: 800, padding: '0 6px' }}>Owner and icon player <span style={{ color: 'var(--text3)', fontWeight: 600 }}>(optional)</span></legend>
      <div style={{ fontSize: '0.72rem', color: 'var(--text3)', marginBottom: 12, lineHeight: 1.5 }}>
        Shown on this team's slide in the viewer. Leave them empty if this auction has no icon player.
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Slot title="Owner photo" hint="Square or portrait photo works best" shape="round"
          existingUrl={team?.ownerImage} file={values.ownerFile} removed={!!values.removeOwner} fallback={team?.owner}
          error={errs.owner}
          onPick={(f, e) => { setErrs(x => ({ ...x, owner: e })); if (f) set({ ownerFile: f, removeOwner: false }); }}
          onRemove={() => set({ ownerFile: null, removeOwner: !!team?.ownerImage })} />

        <div>
          <label style={lab} htmlFor="icon-player-name">Icon player name</label>
          <input id="icon-player-name" value={iconName} maxLength={60} placeholder="For example: Virat Kohli"
            onChange={e => set({ iconPlayerName: e.target.value })}
            style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 8, padding: '10px 12px', fontSize: '16px' }} />
        </div>

        <Slot title="Icon player photo" hint="Optional, shown next to the name" shape="round"
          existingUrl={team?.iconPlayerImage} file={values.iconFile} removed={!!values.removeIcon} fallback={iconName}
          error={errs.icon}
          onPick={(f, e) => { setErrs(x => ({ ...x, icon: e })); if (f) set({ iconFile: f, removeIcon: false }); }}
          onRemove={() => set({ iconFile: null, removeIcon: !!team?.iconPlayerImage })} />
      </div>
    </fieldset>
  );
}