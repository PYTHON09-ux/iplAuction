import { useState, useEffect } from 'react';
import ImageUpload from './ImageUpload';
import TeamMediaFields from './TeamMediaFields';
import { useApp } from '../context/AppContext';
import { api } from '../utils/api';

const EMPTY = { name: '', shortName: '', owner: '', city: '', color: '#3B82F6', budget: 8000000, minPlayers: 11, maxPlayers: 15 };
const COLORS = ['#1E40AF', '#DC2626', '#D97706', '#7C3AED', '#065F46', '#BE185D', '#0E7490', '#92400E', '#1D4ED8', '#B45309'];

export default function TeamModal({ team, defaultBudget, onSave, onClose, saving = false }) {
  const [form, setForm] = useState(EMPTY);
  const [logoFile, setLogoFile] = useState(null);
  const [media, setMedia] = useState({});          // owner photo + icon player (see TeamMediaFields)
  const [tried, setTried] = useState(false);       // show problems only after the first Save attempt

  useEffect(() => {
    setForm(team ? { ...EMPTY, ...team } : { ...EMPTY, budget: defaultBudget || 8000000 });
    setLogoFile(null);
    setMedia({});
    setTried(false);
  }, [team, defaultBudget]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const { activeEvent } = useApp();
  const [pool, setPool] = useState([]);
  const [noSubs, setNoSubs] = useState(false);
  const eventId = team?.auctionEvent || activeEvent?._id;

  useEffect(() => {
    if (eventId) api.getPlayers({ auctionEvent: eventId }).then(setPool).catch(() => setPool([]));
  }, [eventId]);
  useEffect(() => { setNoSubs(!!team && team.minPlayers === team.maxPlayers); }, [team]);

  const picker = (key, label, none) => (
    <div className="form-group">
      <label>{label}</label>
      <select className="form-control" value={form[key] || ''} onChange={e => {
        const p = pool.find(x => x._id === e.target.value);
        set(key, e.target.value);
        if (key === 'ownerPlayer') set('owner', p ? p.name : '');
      }}>
        <option value="">{none}</option>
        {pool.filter(p => ['Available', 'Unsold'].includes(p.status) || p._id === team?.ownerPlayer || p._id === team?.iconPlayer)
          .map(p => <option key={p._id} value={p._id}>{p.name} ({p.role})</option>)}
      </select>
    </div>
  );

  const problems = [];
  if (!String(form.name || '').trim()) problems.push('Team name is required');
  if (!String(form.shortName || '').trim()) problems.push('Short code is required');
  if (!String(form.owner || '').trim()) problems.push('Owner name is required');
  if (!(Number(form.budget) > 0)) problems.push('Purse must be more than 0');
  if (!(Number(form.maxPlayers) >= 1)) problems.push('Max players must be at least 1');
  if (!(Number(form.minPlayers) >= 1)) problems.push('Min players must be at least 1');
  else if (Number(form.minPlayers) > Number(form.maxPlayers)) problems.push('Min players cannot be more than max players');

  const submit = () => {
    if (saving) return;
    setTried(true);
    if (problems.length) return;
    onSave({ ...form, ownerPlayer: form.ownerPlayer || '', iconPlayer: form.iconPlayer || '' }, logoFile, media);
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">{team ? '✏️ Edit Team' : '➕ Add Team'}</h2>

        <div className="form-group">
          <label>Team Logo</label>
          <ImageUpload currentUrl={team?.logo} label="Upload team logo" onFile={setLogoFile} />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Team Name *</label>
            <input className="form-control" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Mumbai Warriors" />
          </div>
          <div className="form-group">
            <label>Short Code * (4 chars)</label>
            <input className="form-control" value={form.shortName} onChange={e => set('shortName', e.target.value.toUpperCase().slice(0, 4))} placeholder="e.g. MUW" />
          </div>
        </div>

        {picker('ownerPlayer', 'Owner who plays in the squad', 'Owner is not playing')}
        {picker('iconPlayer', 'Icon player', 'No icon player')}

        <div className="form-row">
          <div className="form-group">
            <label>Owner Name *</label>
            <input className="form-control" value={form.owner} onChange={e => set('owner', e.target.value)} placeholder="Owner name" disabled={!!form.ownerPlayer} />
          </div>
          <div className="form-group">
            <label>City</label>
            <input className="form-control" value={form.city} onChange={e => set('city', e.target.value)} placeholder="City" />
          </div>
        </div>

        <div className="form-group">
          <label>Purse / Budget (₹) *</label>
          <input type="number" className="form-control" value={form.budget} onChange={e => set('budget', Number(e.target.value))} min="1" />
        </div>

        <label style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <input type="checkbox" checked={noSubs} onChange={e => {
            setNoSubs(e.target.checked);
            if (e.target.checked) set('maxPlayers', form.minPlayers);
          }} />
          No substitutes (auction the playing squad only)
        </label>
        {noSubs && (
          <div className="form-group">
            <label>Playing squad size *</label>
            <input type="number" className="form-control" min="1" max="30" value={form.minPlayers}
              onChange={e => { const n = Number(e.target.value); setForm(f => ({ ...f, minPlayers: n, maxPlayers: n })); }} />
          </div>
        )}

        {!noSubs && (
          <div className="form-row">
            <div className="form-group">
              <label>Min Players *</label>
              <input type="number" inputMode="numeric" className="form-control" value={form.minPlayers} onChange={e => set('minPlayers', Number(e.target.value))} min="1" max="30" />
            </div>
            <div className="form-group">
              <label>Max Players *</label>
              <input type="number" inputMode="numeric" className="form-control" value={form.maxPlayers} onChange={e => set('maxPlayers', Number(e.target.value))} min="1" max="30" />
            </div>
          </div>
        )}

        <div style={{ fontSize: '0.72rem', color: 'var(--text3)', margin: '-6px 0 12px', lineHeight: 1.5 }}>
          Purse is only held back for the players a team still needs to reach the <b>minimum</b>. The <b>maximum</b> is the most a team can buy.
        </div>

        <div className="form-group">
          <label>Team Color</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6, alignItems: 'center' }}>
            {COLORS.map(c => (
              <div key={c} onClick={() => set('color', c)}
                style={{ width: 30, height: 30, background: c, borderRadius: 8, cursor: 'pointer', border: form.color === c ? '3px solid white' : '2px solid transparent', transition: 'all 0.15s', boxShadow: form.color === c ? `0 0 10px ${c}` : 'none' }} />
            ))}
            <input type="color" value={form.color} onChange={e => set('color', e.target.value)} style={{ width: 30, height: 30, border: 'none', borderRadius: 8, cursor: 'pointer', background: 'none' }} title="Custom color" />
          </div>
        </div>

        <TeamMediaFields team={team} values={media} onChange={setMedia} />

        {tried && problems.length > 0 && (
          <div role="alert" style={{ marginTop: 14, padding: '10px 12px', borderRadius: 8, background: 'rgba(240,74,74,.12)', border: '1px solid rgba(240,74,74,.3)', color: 'var(--red)', fontSize: '0.82rem', lineHeight: 1.5 }}>
            {problems.map(p => <div key={p}>• {p}</div>)}
          </div>
        )}

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {saving ? 'Saving…' : team ? 'Update Team' : 'Add Team'}
          </button>
        </div>
      </div>
    </div>
  );
}