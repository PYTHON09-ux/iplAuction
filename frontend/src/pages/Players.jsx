import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency, buildFormData, ROLE_COLORS } from '../utils/api';
import PlayerModal from '../components/PlayerModal';
import Icon from '../components/Icon';
import { showPlayersReport } from '../utils/exportPlayersPdf';

export default function Players() {
  const { players, refreshPlayers, activeEvent, showToast } = useApp();
  const [filter, setFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editPlayer, setEditPlayer] = useState(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const params = () => (activeEvent ? { auctionEvent: activeEvent._id } : {});

  useEffect(() => { refreshPlayers(params()); }, [activeEvent]);

  const filtered = players.filter(p => {
    const matchStatus = filter === 'All' || p.status === filter;
    const matchRole = roleFilter === 'All' || p.role === roleFilter;
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchRole && matchSearch;
  });

  const handleSave = async (form, imageFile) => {
    setSaving(true);
    try {
      const data = { ...form };
      if (activeEvent && !editPlayer) data.auctionEvent = activeEvent._id;
      const fd = buildFormData(data, imageFile, 'image');
      if (editPlayer) { await api.updatePlayer(editPlayer._id, fd); showToast('Player updated'); }
      else { await api.createPlayer(fd); showToast('Player added'); }
      setShowModal(false); setEditPlayer(null);
      refreshPlayers(params());
    } catch (e) { showToast(e.message, 'error'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    try { await api.deletePlayer(p._id); showToast('Player deleted'); refreshPlayers(params()); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const handleReset = async (p) => {
    if (!window.confirm(`Reset ${p.name} to Available?`)) return;
    try { await api.resetPlayer(p._id); showToast(`${p.name} reset`); refreshPlayers(params()); }
    catch (e) { showToast(e.message, 'error'); }
  };

  const toggleAuction = async (p) => {
    const fd = new FormData();
    fd.append('inAuction', String(p.inAuction === false));
    try {
      await api.updatePlayer(p._id, fd);
      showToast(p.inAuction === false ? `${p.name} added to auction` : `${p.name} removed from auction`);
      refreshPlayers(params());
    } catch (e) { showToast(e.message, 'error'); }
  };


  // Export what is on screen (current filters) as a PDF with every registration detail and the stats
  const handleExport = async () => {
    // open the tab now, inside the click, so pop-up blockers allow it; it is filled in after the data arrives
    const win = window.open('', '_blank');
    if (!win) return showToast('Allow pop-ups for this site to export the PDF', 'error');
    win.document.write('<p style="font-family:sans-serif;padding:24px">Preparing player list…</p>');
    setExporting(true);
    try {
      const all = await api.exportPlayers(params());
      const ids = new Set(filtered.map(p => p._id));
      const rows = all.filter(p => ids.has(p._id));
      if (rows.length === 0) { win.close(); return showToast('No players to export', 'error'); }
      const bits = [];
      if (filter !== 'All') bits.push(filter);
      if (roleFilter !== 'All') bits.push(roleFilter);
      if (search) bits.push(`"${search}"`);
      showPlayersReport(win, rows, {
        title: `${activeEvent ? activeEvent.name : 'All auctions'} - Players`,
        subtitle: activeEvent?.season ? `Season ${activeEvent.season}` : '',
        filters: bits.join(', '),
      });
    } catch (e) { win.close(); showToast(e.message, 'error'); }
    finally { setExporting(false); }
  };

  const initials = (name) => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1><Icon name="user" size={28} /> Players</h1>
          <p>{players.length} total · {activeEvent ? activeEvent.name : 'All auctions'}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={handleExport} disabled={exporting || filtered.length === 0}>
            <Icon name={exporting ? 'sync' : 'download'} size={16} className={exporting ? 'a-spin' : ''} /> {exporting ? 'Preparing…' : 'Export PDF'}
          </button>
          <button className="btn btn-primary" onClick={() => { setEditPlayer(null); setShowModal(true); }}>
            <Icon name="plus" size={16} /> Add player
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-wrap">
          <Icon name="search" size={15} />
          <input className="form-control" style={{ paddingLeft: 34, width: 200, minHeight: 36 }} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search players" />
        </div>
        <div className="chip-row">
          {['All', 'Available', 'Sold', 'Unsold'].map(s => (
            <button key={s} className={`filter-btn ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s}</button>
          ))}
        </div>
        <div className="filter-divider" />
        <div className="chip-row">
          {['All', 'Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'].map(r => (
            <button key={r} className={`filter-btn ${roleFilter === r ? 'active' : ''}`} onClick={() => setRoleFilter(r)}>{r === 'All' ? 'All roles' : r}</button>
          ))}
        </div>
        <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text3)', whiteSpace: 'nowrap' }}>{filtered.length} results</span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state"><div className="icon"><Icon name="user" size={30} /></div><p>No players match these filters</p></div>
      ) : (
        <div className="player-grid">
          {filtered.map(p => {
            const roleColor = ROLE_COLORS[p.role] || '#64748b';
            return (
              <div key={p._id} className="player-card" onClick={() => { setEditPlayer(p); setShowModal(true); }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: roleColor }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 4 }}>
                  {p.imageUrl
                    ? <img src={p.imageUrl} alt={p.name} className="p-avatar" />
                    : <div className="p-avatar-placeholder" style={{ background: `${roleColor}22`, color: roleColor }}>{initials(p.name)}</div>
                  }
                  <span className={`badge badge-${p.status.toLowerCase()}`}>{p.status}</span>
                </div>
                <div className="name">{p.name}</div>
                <div className="meta">
                  <span style={{ color: roleColor, fontWeight: 600 }}>{p.role}</span> · Age {p.age}
                </div>
                {p.stats && (
                  <div style={{ display: 'flex', gap: 12, fontSize: '0.75rem', color: 'var(--text2)', marginBottom: 10, flexWrap: 'wrap' }}>
                    {p.stats.runs > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="bat" size={13} />{p.stats.runs}</span>}
                    {p.stats.wickets > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="target" size={13} />{p.stats.wickets}</span>}
                    {p.stats.matches > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="chart" size={13} />{p.stats.matches}</span>}
                  </div>
                )}
                <div className="price-row">
                  <span style={{ fontSize: '0.78rem', color: 'var(--text3)' }}>Base {formatCurrency(p.basePrice)}</span>
                  {p.status === 'Sold' && p.soldPrice && <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--green)' }}>{formatCurrency(p.soldPrice)}</span>}
                </div>
                {p.status === 'Sold' && p.team && (
                  <div style={{ marginTop: 7, fontSize: '0.78rem', color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    {p.team.logo ? <img src={p.team.logo} alt="" style={{ width: 16, height: 16, borderRadius: 4, objectFit: 'cover' }} /> : <Icon name="shield" size={14} />}
                    {p.team.name}
                  </div>
                )}


                <div style={{ display: 'flex', gap: 6, marginTop: 12 }} onClick={e => e.stopPropagation()}>
                  {p.status === 'Available' && (
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleAuction(p)}>
                      {p.inAuction === false ? 'Add to auction' : 'Mark icon / owner'}
                    </button>
                  )}
                  {(p.status === 'Sold' || p.status === 'Unsold') && (
                    <button className="btn btn-secondary btn-sm" onClick={() => handleReset(p)}><Icon name="undo" size={14} /> Reset</button>
                  )}
                  <button className="btn btn-danger btn-sm btn-icon" style={{ marginLeft: 'auto' }} onClick={() => handleDelete(p)} aria-label={`Delete ${p.name}`}><Icon name="trash" size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <PlayerModal player={editPlayer} onSave={handleSave} onClose={() => { setShowModal(false); setEditPlayer(null); }} />
      )}
    </div>
  );
}