import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency, buildFormData } from '../utils/api';
import ImageUpload from '../components/ImageUpload';
import Icon from '../components/Icon';
import ThemePicker from '../theme/ThemePicker';

const EMPTY_EVENT = { name: '', themeId: 'classic', transitionUrl: '', description: '', season: '', defaultTeamBudget: 8000000, defaultBasePrice: 100000, minBidIncrement: 10000, status: 'Draft', categoryCapEnabled: false, categoryCaps: { batsman: '', bowler: '', allRounder: '' } };

// the only fields an auction form edits (nothing else is sent to the server)
const EDITABLE = ['name', 'themeId', 'transitionUrl', 'description', 'season', 'defaultTeamBudget', 'defaultBasePrice', 'minBidIncrement', 'status', 'categoryCapEnabled', 'categoryCaps'];
const pickEditable = (src) => EDITABLE.reduce((o, k) => { o[k] = src?.[k] ?? EMPTY_EVENT[k]; return o; }, {});

const Row = ({ label, value }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
    <span style={{ color: 'var(--text3)' }}>{label}</span>
    <span style={{ fontWeight: 600 }}>{value}</span>
  </div>
);

export default function Events({ setPage }) {
  const { events, refreshEvents, activeEvent, setActiveEvent, showToast } = useApp();
  const [showCreate, setShowCreate] = useState(false);
  const [editEvent, setEditEvent] = useState(null);
  const [form, setForm] = useState(EMPTY_EVENT);
  const [logoFile, setLogoFile] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { refreshEvents(); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const openCreate = () => { setForm(EMPTY_EVENT); setLogoFile(null); setEditEvent(null); setShowCreate(true); };
  const openEdit = (ev) => { setForm(pickEditable(ev)); setLogoFile(null); setEditEvent(ev); setShowCreate(true); };

  const handleSave = async () => {
    if (!form.name.trim()) return showToast('Event name is required', 'error');
    setLoading(true);
    try {
      const fd = buildFormData(pickEditable({ ...form, name: form.name.trim() }), logoFile, 'logo');
      if (editEvent) {
        const updated = await api.updateEvent(editEvent._id, fd);
        // keep the selected auction in sync so other pages show the new name, logo and limits
        if (activeEvent?._id === editEvent._id) setActiveEvent({ ...activeEvent, ...updated });
        showToast('Auction updated');
      } else {
        await api.createEvent(fd);
        showToast('Auction created');
      }
      setShowCreate(false);
      refreshEvents();
    } catch (e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (ev) => {
    if (!window.confirm(`Delete "${ev.name}"? This will remove all teams, sessions and reset players.`)) return;
    try {
      await api.deleteEvent(ev._id);
      showToast('Auction deleted');
      if (activeEvent?._id === ev._id) setActiveEvent(null);
      refreshEvents();
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleSelect = (ev) => {
    setActiveEvent(ev);
    showToast(`Switched to ${ev.name}`);
    setPage('dashboard');
  };

  const copyViewerLink = (ev) => {
    const url = `${window.location.origin}/viewer/${ev.viewerToken}`;
    navigator.clipboard.writeText(url).then(() => showToast('Viewer link copied')).catch(() => showToast(url, 'info'));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1><Icon name="trophy" size={28} /> Auctions</h1>
          <p>Create and manage your cricket auction events</p>
        </div>
        <div className="page-actions">
          {/* <button className="btn btn-secondary" onClick={async () => {
            try { const r = await api.seedDemo(); showToast(r.message); refreshEvents(); } catch (e) { showToast(e.message, 'error'); }
          }}><Icon name="seed" size={16} /> Load demo</button> */}
          <button className="btn btn-primary" onClick={openCreate}><Icon name="plus" size={16} /> New auction</button>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="empty-state">
          <div className="icon"><Icon name="trophy" size={30} /></div>
          <p>No auctions yet. Create one to get started.</p>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={openCreate}><Icon name="plus" size={16} /> Create auction</button>
        </div>
      ) : (
        <div className="event-grid">
          {events.map(ev => {
            const isActive = activeEvent?._id === ev._id;
            const status = ev.status || 'Draft';
            return (
              <div key={ev._id} className="event-card" style={isActive ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 1px var(--accent), var(--shadow)' } : undefined}>
                <div className="event-card-header">
                  <div className="event-logo">
                    {ev.logo ? <img src={ev.logo} alt={ev.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <Icon name="ball" size={26} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '1.08rem', fontFamily: 'Rajdhani', lineHeight: 1.25, marginBottom: 5 }}>{ev.name}</div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>
                      {ev.season && <span style={{ fontSize: '0.78rem', color: 'var(--text3)' }}>Season {ev.season}</span>}
                    </div>
                  </div>
                </div>

                <div className="event-card-body">
                  {ev.description && <p style={{ fontSize: '0.84rem', color: 'var(--text2)', margin: '0 0 12px', lineHeight: 1.5 }}>{ev.description}</p>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 14 }}>
                    <Row label="Default purse" value={formatCurrency(ev.defaultTeamBudget)} />
                    <Row label="Base price" value={formatCurrency(ev.defaultBasePrice)} />
                    <Row label="Min bid increment" value={formatCurrency(ev.minBidIncrement)} />
                    <Row label="Teams" value={ev.teams?.length || 0} />
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text3)', fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Icon name="link" size={13} /> Viewer link
                    </div>
                    <div className="copy-box">
                      <span>{window.location.origin}/viewer/{ev.viewerToken}</span>
                      <button className="btn btn-secondary btn-sm" onClick={() => copyViewerLink(ev)}><Icon name="copy" size={14} /> Copy</button>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text3)', marginTop: 5 }}>Token: <strong style={{ color: 'var(--accent2)', letterSpacing: 2 }}>{ev.viewerToken}</strong></div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className={`btn btn-sm ${isActive ? 'btn-secondary' : 'btn-primary'}`} style={{ flex: 1 }} onClick={() => handleSelect(ev)}>
                      {isActive ? <><Icon name="check" size={15} /> Selected</> : <><Icon name="play" size={13} /> Use this</>}
                    </button>
                    <button className="btn btn-secondary btn-sm btn-icon" onClick={() => openEdit(ev)} title="Edit" aria-label="Edit auction"><Icon name="edit" size={15} /></button>
                    <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(ev)} title="Delete" aria-label="Delete auction"><Icon name="trash" size={15} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal modal-lg">
            <button className="modal-close" onClick={() => setShowCreate(false)} aria-label="Close"><Icon name="x" size={16} /></button>
            <h2 className="modal-title"><Icon name={editEvent ? 'edit' : 'trophy'} size={24} /> {editEvent ? 'Edit auction' : 'Create new auction'}</h2>

            <div className="form-group">
              <label>Auction logo / banner</label>
              <ImageUpload currentUrl={editEvent?.logo} label="Upload auction logo" onFile={setLogoFile} />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Auction name *</label>
                <input className="form-control" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Local T20 Auction 2025" />
              </div>
              <div className="form-group">
                <label>Season</label>
                <input className="form-control" value={form.season} onChange={e => set('season', e.target.value)} placeholder="2025" />
              </div>
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea className="form-control" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Brief description..." rows={2} style={{ resize: 'vertical' }} />
            </div>

            <div className="form-row-3">
              <div className="form-group">
                <label>Default team purse (₹)</label>
                <input type="number" inputMode="numeric" className="form-control" value={form.defaultTeamBudget} onChange={e => set('defaultTeamBudget', Number(e.target.value))} min="100000" step="100000" />
              </div>
              <div className="form-group">
                <label>Default base price (₹)</label>
                <input type="number" inputMode="numeric" className="form-control" value={form.defaultBasePrice} onChange={e => set('defaultBasePrice', Number(e.target.value))} min="10000" step="10000" />
              </div>
              <div className="form-group">
                <label>Min bid increment (₹)</label>
                <input type="number" inputMode="numeric" className="form-control" value={form.minBidIncrement} onChange={e => set('minBidIncrement', Number(e.target.value))} min="1000" step="1000" />
              </div>
            </div>

            <div className="form-group">
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={!!form.categoryCapEnabled}
                  onChange={e => set('categoryCapEnabled', e.target.checked)} />
                Limit players per category in each team
              </label>
            </div>
            {form.categoryCapEnabled && (
              <div className="form-row-3">
                {[['batsman', 'Max batsmen'], ['bowler', 'Max bowlers'], ['allRounder', 'Max all-rounders']].map(([key, label]) => (
                  <div className="form-group" key={key}>
                    <label>{label}</label>
                    <input type="number" min="0" step="1" className="form-control" placeholder="No limit"
                      value={form.categoryCaps?.[key] ?? ''}
                      onChange={e => set('categoryCaps', { ...form.categoryCaps, [key]: e.target.value === '' ? '' : Number(e.target.value) })} />
                  </div>
                ))}
              </div>
            )}

            <div className="form-group">
              <label>Status</label>
              <select className="form-control" value={form.status} onChange={e => set('status', e.target.value)}>
                <option>Draft</option><option>Active</option><option>Completed</option>
              </select>
            </div>
            <ThemePicker themeId={form.themeId} transitionUrl={form.transitionUrl}
              onChange={patch => setForm(f => ({ ...f, ...patch }))} />
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
                {loading ? 'Saving…' : editEvent ? 'Update auction' : 'Create auction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}