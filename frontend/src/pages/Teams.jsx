import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency, buildFormData, ROLE_COLORS } from '../utils/api';
import TeamModal from '../components/TeamModal';
import Icon from '../components/Icon';
import TeamsPdfExport from '../components/TeamsPdfExport';
import SquadMoves from '../components/SquadMoves';


// image urls and public ids belong to the server: never send them back
const SERVER_IMAGE_KEYS = ['logoPublicId', 'ownerImage', 'ownerImagePublicId', 'iconPlayerImage', 'iconPlayerImagePublicId'];
const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

export default function Teams() {
  const { teams, refreshTeams, activeEvent, showToast } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [editTeam, setEditTeam] = useState(null);
  const [expandedTeam, setExpandedTeam] = useState(null);
  const [teamDetails, setTeamDetails] = useState({});
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);                // blocks a second Save while one is still being sent
  const [showExport, setShowExport] = useState(false);
  const [showMoves, setShowMoves] = useState(false);
  const params = () => (activeEvent ? { auctionEvent: activeEvent._id } : {});

  useEffect(() => { refreshTeams(params()); }, [activeEvent]);

  const loadTeamDetails = async (id) => {
    if (expandedTeam === id) { setExpandedTeam(null); return; }
    try {
      const t = await api.getTeam(id);
      setTeamDetails(d => ({ ...d, [id]: t }));
      setExpandedTeam(id);
    } catch (e) { showToast(e.message, 'error'); }
  };

  // media (optional, from TeamMediaFields): { iconPlayerName, ownerFile, iconFile, removeOwner, removeIcon }
  const handleSave = async (form, logoFile, media = {}) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setSaving(true);
    try {
      const data = { ...form };
      SERVER_IMAGE_KEYS.forEach(k => delete data[k]);
      if (activeEvent && !editTeam) data.auctionEvent = activeEvent._id;
      if (media.iconPlayerName !== undefined) data.iconPlayerName = media.iconPlayerName;
      if (media.ownerFile) data.ownerImage = media.ownerFile;
      if (media.iconFile) data.iconImage = media.iconFile;
      if (media.removeOwner && !media.ownerFile) data.removeOwnerImage = '1';
      if (media.removeIcon && !media.iconFile) data.removeIconPlayer = '1';
      const fd = buildFormData(data, logoFile, 'logo');
      if (editTeam) { await api.updateTeam(editTeam._id, fd); showToast('Team updated'); }
      else { await api.createTeam(fd); showToast('Team created'); }
      setShowModal(false); setEditTeam(null);
      refreshTeams(params());
    } catch (e) { showToast(e.message, 'error'); }
    finally { busyRef.current = false; setSaving(false); }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete ${t.name}? All their players will be reset.`)) return;
    try {
      await api.deleteTeam(t._id);
      showToast('Team deleted');
      refreshTeams(params());
    } catch (e) { showToast(e.message, 'error'); }
  };

  return (
    <div>

      <div className="page-header">
        <div>
          <h1><Icon name="shield" size={28} /> Teams</h1>
          <p>{teams.length} teams · {activeEvent ? activeEvent.name : 'All auctions'}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" disabled={!activeEvent} onClick={() => setShowMoves(true)}>Squad moves</button>
          <button className="btn btn-secondary" onClick={() => setShowExport(true)} disabled={teams.length === 0}>
            <Icon name="download" size={16} /> Export PDF
          </button>
          <button className="btn btn-primary" onClick={() => { setEditTeam(null); setShowModal(true); }}>
            <Icon name="plus" size={16} /> Add team
          </button>
        </div>
      </div>

      {teams.length === 0 ? (
        <div className="empty-state">
          <div className="icon"><Icon name="shield" size={30} /></div>
          <p>No teams yet. Add a team to get started.</p>
        </div>
      ) : (
        <div className="team-grid">
          {teams.map(t => {
            const spent = t.budget - t.remainingBudget;
            const pct = t.budget ? Math.round((spent / t.budget) * 100) : 0;
            const details = teamDetails[t._id];
            const isExpanded = expandedTeam === t._id;
            const low = t.remainingBudget < t.budget * 0.2;
            const hasIcon = !!(t.iconPlayerName || t.iconPlayerImage);
            return (
              <div key={t._id} className="team-card" style={{ borderTop: `3px solid ${t.color}` }}>
                <div className="team-card-header">
                  <div className="team-badge" style={{ background: t.logo ? 'var(--bg3)' : t.color }}>
                    {t.logo
                      ? <img src={t.logo} alt={t.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : t.shortName}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '1.08rem', fontFamily: 'Rajdhani', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {t.ownerImage
                        ? <img src={t.ownerImage} alt="" style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
                        : <Icon name="user" size={13} />}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.owner}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-secondary btn-sm btn-icon" onClick={() => { setEditTeam(t); setShowModal(true); }} aria-label="Edit team"><Icon name="edit" size={15} /></button>
                    <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(t)} aria-label="Delete team"><Icon name="trash" size={15} /></button>
                  </div>
                </div>
                <div className="team-card-body">
                  <div className="team-stat-row"><span className="label">Total purse</span><span className="val">{formatCurrency(t.budget)}</span></div>
                  <div className="team-stat-row">
                    <span className="label">Remaining</span>
                    <span className="val" style={{ color: low ? 'var(--red)' : 'var(--green)' }}>{formatCurrency(t.remainingBudget)}</span>
                  </div>
                  <div className="team-stat-row"><span className="label">Spent</span><span className="val">{formatCurrency(spent)}</span></div>
                  <div className="team-stat-row"><span className="label">Players</span><span className="val">{t.players.length} / {t.maxPlayers}</span></div>
                  {hasIcon && (
                    <div className="team-stat-row">
                      <span className="label">Icon player</span>
                      <span className="val" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        {t.iconPlayerImage
                          ? <img src={t.iconPlayerImage} alt="" style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
                          : <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--bg3)', fontSize: '0.6rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{initials(t.iconPlayerName)}</span>}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.iconPlayerName || 'Icon player'}</span>
                      </span>
                    </div>
                  )}
                  <div className="budget-bar"><div className="budget-bar-fill" style={{ width: `${pct}%`, background: t.color }} /></div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text3)', marginTop: 5 }}>{pct}% of purse used</div>

                  <button className="btn btn-secondary btn-sm" style={{ marginTop: 12, width: '100%' }} onClick={() => loadTeamDetails(t._id)} aria-expanded={isExpanded}>
                    <Icon name={isExpanded ? 'chevronUp' : 'chevronDown'} size={15} /> {isExpanded ? 'Hide roster' : 'View roster'}
                  </button>

                  {isExpanded && details && (
                    <div style={{ marginTop: 10 }}>
                      {details.players.length === 0 ? (
                        <div style={{ color: 'var(--text3)', fontSize: '0.82rem', textAlign: 'center', padding: '10px 0' }}>No players yet</div>
                      ) : details.players.map(p => (
                        <div key={p._id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                          <div style={{ width: 6, height: 6, borderRadius: '50%', background: ROLE_COLORS[p.role], flexShrink: 0 }} />
                          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }} /> : null}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{p.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text3)' }}>{p.role}</div>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--green)', fontWeight: 600 }}>{formatCurrency(p.soldPrice)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <TeamModal team={editTeam} defaultBudget={activeEvent?.defaultTeamBudget} saving={saving} onSave={handleSave} onClose={() => { setShowModal(false); setEditTeam(null); }} />
      )}
      
      {showMoves && activeEvent && (
        <SquadMoves teams={teams} auctionEvent={activeEvent._id} showToast={showToast}
          onClose={() => setShowMoves(false)}
          onDone={() => { refreshTeams(params()); setTeamDetails({}); setExpandedTeam(null); }} />
      )}

      {showExport && (
        <TeamsPdfExport
          teams={teams}
          auctionName={activeEvent ? activeEvent.name : 'All auctions'}
          onClose={() => setShowExport(false)}
        />
      )}

    </div>
  );
}