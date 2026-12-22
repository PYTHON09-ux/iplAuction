import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, sponsorImg } from '../utils/api';

/* Shrinks big logos before upload (keeps transparency for PNG/WebP). */
async function shrink(file, max = 900) {
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise(r => c.toBlob(r, type, 0.88));
  return new File([blob], file.name, { type });
}

export default function SponsorManager() {
  const { activeEvent, showToast } = useApp();
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [tier, setTier] = useState('Partner');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!activeEvent) return setList([]);
    try { setList(await api.getSponsors({ auctionEvent: activeEvent._id })); } catch (e) { /* route not deployed yet */ }
  };
  useEffect(() => { load(); }, [activeEvent?._id]);

  const add = async () => {
    if (!name.trim()) return showToast('Enter the sponsor name', 'error');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('auctionEvent', activeEvent._id);
      fd.append('name', name.trim());
      fd.append('tier', tier);
      if (file) fd.append('image', await shrink(file));
      await api.addSponsor(fd);
      setName(''); setFile(null); setTier('Partner');
      showToast('Sponsor added');
      load();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const remove = async (s) => {
    if (!window.confirm(`Remove ${s.name}?`)) return;
    try { await api.deleteSponsor(s._id); load(); } catch (e) { showToast(e.message, 'error'); }
  };

  const field = { background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 11px', fontSize: '0.85rem', outline: 'none', minWidth: 0 };

  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: 14, marginBottom: 14 }}>
      <div style={{ fontSize: '0.7rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700, marginBottom: 4 }}>Sponsors</div>
      <div style={{ fontSize: '0.73rem', color: 'var(--text3)', marginBottom: 11 }}>
        Shown on the viewer page as a scrolling banner, and as a showcase between players.
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <input style={{ ...field, flex: '1 1 160px' }} placeholder="Sponsor name" value={name} onChange={e => setName(e.target.value)} />
        <select style={field} value={tier} onChange={e => setTier(e.target.value)}>
          <option value="Title">Title sponsor</option>
          <option value="Associate">Associate sponsor</option>
          <option value="Partner">Partner</option>
          <option value="Platinum">Platinum</option>
        </select>
        <input style={{ ...field, flex: '1 1 160px' }} type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)} />
        <button onClick={add} disabled={busy} style={{ background: 'var(--accent)', color: '#000', border: 'none', borderRadius: 8, padding: '9px 16px', fontWeight: 800, cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>

      {list.length === 0 ? (
        <div style={{ color: 'var(--text3)', fontSize: '0.8rem', textAlign: 'center', padding: '10px 0' }}>No sponsors yet</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {list.map(s => (
            <div key={s._id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8 }}>
              <div style={{ width: 44, height: 32, borderRadius: 6, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                {s.imagePath ? <img src={sponsorImg(s)} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} /> : <span style={{ fontSize: '0.6rem', color: '#999' }}>none</span>}
              </div>
              <div style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</div>
              <span style={{ fontSize: '0.68rem', color: 'var(--text3)' }}>{s.tier}</span>
              <button onClick={() => remove(s)} style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--red)', borderRadius: 6, padding: '4px 9px', fontSize: '0.72rem', cursor: 'pointer' }}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}