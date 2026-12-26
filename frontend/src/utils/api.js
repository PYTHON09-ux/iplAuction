const BASE = 'https://iplauction-production-ee83.up.railway.app/api';
export const SOCKET_URL = BASE.replace(/\/api\/?$/, '');

const getToken = () => localStorage.getItem('ca_token');

const handle = async (res) => {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    if (res.status === 401) { localStorage.removeItem('ca_token'); window.location.reload(); }
    const e = new Error(err.error || 'Request failed');
    // the auction routes also send a machine readable code (STALE_BID, DUPLICATE_REQUEST, EXCEEDS_MAX_BID ...)
    e.status = res.status;
    e.code = err.code;
    e.details = err.details;
    e.applied = err.applied;
    throw e;
  }
  return res.json();
};

/* for the public pages (team portal, registration): a 401 must not touch the admin login */
const handleSoft = async (res) => {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const e = new Error(err.error || 'Request failed');
    e.status = res.status;
    throw e;
  }
  return res.json();
};
const teamHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('team_token') || ''}` });

const authHeaders = (extra = {}) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getToken()}`,
  ...extra,
});

const authFormHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

export const api = {
  // Auth
  needsSetup: () => fetch(`${BASE}/auth/needs-setup`).then(handle),
  setup: (data) => fetch(`${BASE}/auth/setup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(handle),
  login: (data) => fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(handle),
  me: () => fetch(`${BASE}/auth/me`, { headers: authHeaders() }).then(handle),
  changePassword: (data) => fetch(`${BASE}/auth/password`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(data) }).then(handle),

  // Auction Events
  getEvents: () => fetch(`${BASE}/events`).then(handle),
  getEvent: (id) => fetch(`${BASE}/events/${id}`).then(handle),
  createEvent: (fd) => fetch(`${BASE}/events`, { method: 'POST', headers: authFormHeaders(), body: fd }).then(handle),
  updateEvent: (id, fd) => fetch(`${BASE}/events/${id}`, { method: 'PUT', headers: authFormHeaders(), body: fd }).then(handle),
  deleteEvent: (id) => fetch(`${BASE}/events/${id}`, { method: 'DELETE', headers: authHeaders() }).then(handle),
  getEventLive: (token) => fetch(`${BASE}/events/${token}/live`).then(handle),

  // Sponsors  (NEW)
  getSponsors: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/sponsors?${q}`).then(handle); },
  addSponsor: (fd) => fetch(`${BASE}/sponsors`, { method: 'POST', headers: authFormHeaders(), body: fd }).then(handle),
  deleteSponsor: (id) => fetch(`${BASE}/sponsors/${id}`, { method: 'DELETE', headers: authHeaders() }).then(handle),

  // Players
  getPlayers: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/players${q ? '?' + q : ''}`).then(handle); },
  getPlayer: (id) => fetch(`${BASE}/players/${id}`).then(handle),
  createPlayer: (fd) => fetch(`${BASE}/players`, { method: 'POST', headers: authFormHeaders(), body: fd }).then(handle),
  updatePlayer: (id, fd) => fetch(`${BASE}/players/${id}`, { method: 'PUT', headers: authFormHeaders(), body: fd }).then(handle),
  deletePlayer: (id) => fetch(`${BASE}/players/${id}`, { method: 'DELETE', headers: authHeaders() }).then(handle),
  // requestId (optional): the same id sent twice is only processed once
  resetPlayer: (id, requestId) => fetch(`${BASE}/auction/reset-player`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ playerId: id, requestId }) }).then(handle),

  // Teams
  getTeams: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/teams${q ? '?' + q : ''}`).then(handle); },
  getTeam: (id) => fetch(`${BASE}/teams/${id}`).then(handle),
  createTeam: (fd) => fetch(`${BASE}/teams`, { method: 'POST', headers: authFormHeaders(), body: fd }).then(handle),
  updateTeam: (id, fd) => fetch(`${BASE}/events/team/${id}`, { method: 'PUT', headers: authFormHeaders(), body: fd }).then(handle),
  deleteTeam: (id) => fetch(`${BASE}/teams/${id}`, { method: 'DELETE', headers: authHeaders() }).then(handle),
  trade: (body) => fetch(`${BASE}/squad/trade`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) }).then(handle),
  acquire: (body) => fetch(`${BASE}/squad/acquire`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) }).then(handle),
  // Auction
  getCurrentAuction: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/auction/current${q ? '?' + q : ''}`).then(handle); },
  getAuctionHistory: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/auction/history${q ? '?' + q : ''}`).then(handle); },
  getAuctionStats: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/auction/stats${q ? '?' + q : ''}`).then(handle); },
  // each team's real highest bid for the player on the block (same maths the server enforces)
  getBidPower: (params = {}) => { const q = new URLSearchParams(params).toString(); return fetch(`${BASE}/auction/bid-power${q ? '?' + q : ''}`, { headers: authHeaders() }).then(handle); },
  startAuction: (playerId, auctionEvent) => fetch(`${BASE}/auction/start`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ playerId, auctionEvent }) }).then(handle),
  // extra (optional): { requestId, expectedCurrentBid } for a single bid
  placeBid: (sessionId, teamId, amount, extra = {}) => fetch(`${BASE}/auction/bid`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ sessionId, teamId, amount, ...extra }) }).then(handle),
  // extra (optional): { requestId, expectedBids } so a repeated or outdated batch is never applied twice
  placeBids: (sessionId, ops, extra = {}) => fetch(`${BASE}/auction/bid-batch`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ sessionId, ops, ...extra }) }).then(handle),
  markSold: (sessionId, requestId) => fetch(`${BASE}/auction/sold`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ sessionId, requestId }) }).then(handle),
  markUnsold: (sessionId, requestId) => fetch(`${BASE}/auction/unsold`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ sessionId, requestId }) }).then(handle),
  pauseAuction: (sessionId) => fetch(`${BASE}/auction/pause`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ sessionId }) }).then(handle),
  undoBid: (sessionId, extra = {}) => fetch(`${BASE}/auction/undo-bid`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ sessionId, ...extra }) }).then(handle),

  // Team portal (team code login)
  teamLogin: (code) => fetch(`${BASE}/events/portal/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }).then(handleSoft),
  teamMe: () => fetch(`${BASE}/events/portal/me`, { headers: teamHeaders() }).then(handleSoft),
  teamLogout: () => fetch(`${BASE}/events/portal/logout`, { method: 'POST', headers: teamHeaders() }).then(handleSoft).catch(() => { }),
  // Team codes (admin)
  getTeamCodes: (eventId) => fetch(`${BASE}/events/portal/admin/${eventId}/codes`, { headers: authHeaders() }).then(handle),
  regenTeamCode: (teamId) => fetch(`${BASE}/events/portal/admin/team/${teamId}/regenerate`, { method: 'POST', headers: authHeaders() }).then(handle),
  setTeamAccess: (teamId, enabled) => fetch(`${BASE}/events/portal/admin/team/${teamId}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ enabled }) }).then(handle),

  // Existing players complete their details (public link)
  findPlayer: (token, q) => fetch(`${BASE}/events/register/public/${token}/find?q=${encodeURIComponent(q)}`).then(handleSoft),
  getPlayerForUpdate: (token, id) => fetch(`${BASE}/events/register/public/${token}/player/${id}`).then(handleSoft),
  savePlayerUpdate: (token, id, fd) => fetch(`${BASE}/events/register/public/${token}/player/${id}`, { method: 'PUT', body: fd }).then(handleSoft),

  // Player self registration (public link)
  getRegisterInfo: (token) => fetch(`${BASE}/events/register/public/${token}`).then(handleSoft),
  submitRegistration: (token, fd) => fetch(`${BASE}/events/register/public/${token}`, { method: 'POST', body: fd }).then(handleSoft),
  // Registration (admin)
  getRegLink: (eventId) => fetch(`${BASE}/events/register/admin/${eventId}/link`, { headers: authHeaders() }).then(handle),
  updateRegLink: (eventId, body) => fetch(`${BASE}/events/register/admin/${eventId}/link`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(body) }).then(handle),
  resetRegLink: (eventId) => fetch(`${BASE}/events/register/admin/${eventId}/link/reset`, { method: 'POST', headers: authHeaders() }).then(handle),
  getRegistrations: (eventId, status) => fetch(`${BASE}/events/register/admin/${eventId}/list${status ? `?status=${status}` : ''}`, { headers: authHeaders() }).then(handle),
  approveRegistration: (id, body) => fetch(`${BASE}/events/register/admin/registration/${id}/approve`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body || {}) }).then(handle),
  rejectRegistration: (id) => fetch(`${BASE}/events/register/admin/registration/${id}/reject`, { method: 'POST', headers: authHeaders() }).then(handle),
  deleteRegistration: (id) => fetch(`${BASE}/events/register/admin/registration/${id}`, { method: 'DELETE', headers: authHeaders() }).then(handle),
  getRegForm: (eventId) => fetch(`${BASE}/events/register/admin/${eventId}/form`, { headers: authHeaders() }).then(handle),
  saveRegForm: (eventId, fields) => fetch(`${BASE}/events/register/admin/${eventId}/form`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ fields }) }).then(handle),
  resetRegForm: (eventId) => fetch(`${BASE}/events/register/admin/${eventId}/form/reset`, { method: 'POST', headers: authHeaders() }).then(handle),
  getPlayersExport: (eventId, pending) => fetch(`${BASE}/events/register/admin/${eventId}/export${pending ? '?pending=1' : ''}`, { headers: authHeaders() }).then(handle),
  notifyRegistration: (id, channel, kind) => fetch(`${BASE}/events/register/admin/registration/${id}/notify`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ channel, kind }) }).then(handle),
  fetchRegStats: (id) => fetch(`${BASE}/events/register/admin/registration/${id}/fetch-stats`, { method: 'POST', headers: authHeaders() }).then(handle),

  // players pdf export (admin)
  exportPlayers: (params = {}) => {
    if (!params.auctionEvent) return Promise.reject(new Error('Select an auction first'));
    return fetch(`${BASE}/events/register/admin/${params.auctionEvent}/export`, { headers: authHeaders() })
      .then(handle)
      .then(d => d.players.map(p => {
        const reg = p.registration || {};
        const size = [...(p.answers || []), ...(reg.answers || [])].find(a => /jersey\s*size/i.test(a.label || ''))?.value;
        return {
          ...p,
          team: p.team ? { name: p.team } : null,
          mobile: reg.mobile || '',
          email: reg.email || '',
          jerseySize: size || '',
        };
      }));
  },
  // Seed (admin)
  seedDemo: () => fetch(`${BASE}/seed/demo`, { method: 'POST', headers: authHeaders() }).then(handle),
  resetAuction: (auctionEvent) => fetch(`${BASE}/seed/reset`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ auctionEvent }) }).then(handle),
};

/** Full URL of a sponsor's image (empty string when the sponsor has none). */
export const sponsorImg = (s) => (s?.imagePath ? `${BASE}${s.imagePath}` : '');

export const formatCurrency = (amount) => {
  // if (!amount && amount !== 0) return '—';
  // if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)}Cr`;
  // if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  // if (amount >= 1000) return `₹${(amount / 1000).toFixed(0)}K`;
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
  return `₹${amount}`;
};

/** A fresh unique id for one user action. Reuse the SAME id when retrying that action. */
export const newRequestId = () =>
  (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);

/* Keys that belong to the server. A record loaded from the API carries them (and
   populated copies of related documents); sending them back makes updates fail. */
const SERVER_KEYS = new Set(['_id', '__v', 'createdAt', 'updatedAt', 'players', 'teams', 'team', 'createdBy', 'viewerToken']);

export const buildFormData = (obj, imageFile, imageField = 'image') => {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => {
    if (v === null || v === undefined) return;
    if (SERVER_KEYS.has(k)) return;
    if (v instanceof File) { fd.append(k, v); return; }
    if (Array.isArray(v)) {
      if (v.some(x => x && typeof x === 'object' && x._id)) return;   // populated list: skip
      fd.append(k, JSON.stringify(v));
      return;
    }
    if (typeof v === 'object') {
      if (v._id) { fd.append(k, v._id); return; }                    // populated reference: send the id
      fd.append(k, JSON.stringify(v));
      return;
    }
    if (k === imageField && typeof v === 'string' && imageFile) return; // the new file replaces the old URL
    fd.append(k, v);
  });
  if (imageFile) fd.append(imageField, imageFile);
  return fd;
};

export const ROLE_COLORS = { 'Batsman': '#3B82F6', 'Bowler': '#EF4444', 'All-Rounder': '#10B981', 'Wicket-Keeper': '#F59E0B' };
export const STATUS_COLORS = { 'Retained': '#8B5CF6','Available': '#10B981', 'Sold': '#3B82F6', 'Unsold': '#EF4444' };