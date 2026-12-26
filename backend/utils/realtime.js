/**
 * Realtime updates (Socket.IO). Viewers, teams and admin screens get changes the moment they are saved,
 * instead of asking the database every few seconds.
 *
 * Clients connect, then emit  join  with ONE of:
 *   { viewer: 'EVENTTOKEN' }                   public viewer page
 *   { team: '<team portal session token>' }    team portal (same token the portal already uses)
 *   { admin: '<admin JWT>', eventId: '<id>' }  admin screens
 * and then receive  'auction'  events:
 *   bid      { sessionId, currentBid, nextBid, currentBidTeam, bidsCount, lastBid, recentBids (last 5), status }
 *   session  { session }                        a player was put on the block
 *   pause    { sessionId, status }
 *   sold     { sessionId, price, player, team }
 *   unsold   { sessionId, player }
 *   refresh  { reason }                         something else changed: fetch again
 *
 * Everything here is best effort: if sockets are not attached, or an emit fails, the normal HTTP routes
 * still work exactly as before and clients fall back to slow polling.
 */
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const AuctionEvent = require('../models/AuctionEvent');
const TeamAccess = require('../models/TeamAccess');
const Team = require('../models/Team');
const calc = require('./auctionBidCalculator');
const liveCache = require('./liveCache');

const SESSION_MS = 24 * 60 * 60 * 1000;
let io = null;
const incCache = new Map();     // eventId -> { inc, at }
const tokenCache = new Map();   // viewer token -> { eventId, at }

const light = (t) => (t ? { _id: String(t._id), name: t.name, shortName: t.shortName, color: t.color, logo: t.logo } : null);
const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);

async function eventIdForToken(token) {
  const hit = tokenCache.get(token);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.eventId;
  const ev = await AuctionEvent.findOne({ viewerToken: token }).select('_id').lean();
  if (!ev) return null;
  tokenCache.set(token, { eventId: String(ev._id), at: Date.now() });
  return String(ev._id);
}

async function resolveJoin(req) {
  if (req?.viewer) {
    const eventId = await eventIdForToken(String(req.viewer).toUpperCase());
    return eventId ? { eventId, rooms: [`event:${eventId}`] } : null;
  }
  if (req?.team) {
    const token = String(req.team);
    const access = await TeamAccess.findOne({ 'sessions.token': token }).select('team auctionEvent enabled sessions').lean();
    const s = access?.sessions?.find(x => x.token === token);
    if (!access || !access.enabled || !s || Date.now() - new Date(s.createdAt).getTime() > SESSION_MS) return null;
    let eventId = access.auctionEvent ? String(access.auctionEvent) : null;
    if (!eventId) { const t = await Team.findById(access.team).select('auctionEvent').lean(); eventId = t?.auctionEvent ? String(t.auctionEvent) : null; }
    return { eventId, rooms: [...(eventId ? [`event:${eventId}`] : []), `team:${access.team}`] };
  }
  if (req?.admin) {
    try { jwt.verify(String(req.admin), process.env.JWT_SECRET || 'dev_secret_change_me'); } catch { return null; }
    if (!mongoose.isValidObjectId(req.eventId)) return null;
    return { eventId: String(req.eventId), rooms: [`event:${req.eventId}`] };
  }
  return null;
}

function attach(httpServer, { origins } = {}) {
  io = new Server(httpServer, {
    path: '/rt',                                   // own path: the chat server keeps the default /socket.io
    cors: { origin: origins && origins.length ? origins : true },
    pingInterval: 20000, pingTimeout: 20000,
  });
  io.on('connection', (socket) => {
    let joins = 0;
    socket.on('join', async (req, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        if (++joins > 8) return reply({ ok: false, error: 'Too many join attempts' });
        const r = await resolveJoin(req);
        if (!r) return reply({ ok: false, error: 'Not allowed' });
        r.rooms.forEach(room => socket.join(room));
        reply({ ok: true, eventId: r.eventId });
      } catch { reply({ ok: false, error: 'Could not join' }); }
    });
  });
  return io;
}

function emit(eventId, type, payload = {}) {
  try {
    if (!eventId) return;
    liveCache.invalidate(eventId);                                  // the next /live read must see this change
    io?.to(`event:${eventId}`).emit('auction', { type, at: Date.now(), ...payload });
  } catch (e) { /* never let a broadcast break a request */ }
}

async function incrementFor(eventId) {
  const hit = incCache.get(String(eventId));
  if (hit && Date.now() - hit.at < 60000) return hit.event;
  const event = await AuctionEvent.findById(eventId).select('minBidIncrement').lean();
  incCache.set(String(eventId), { event, at: Date.now() });
  return event;
}

/** Current bid state. leader = a team document or null. */
async function emitBid({ eventId, sessionId, status = 'Active', currentBid, basePrice, leader, bidsCount, lastBid, recentBids, event }) {
  try {
    if (!eventId) return;
    let nextBid;
    if (event) incCache.set(String(idOf(eventId)), { event, at: Date.now() });      // the caller already read the event: no extra database read
    try { nextBid = calc.computeNextBid({ session: { currentBidTeam: leader ? idOf(leader) : null, currentBid, basePrice }, event: event || await incrementFor(idOf(eventId)) }); } catch { /* clients can compute it */ }
    emit(idOf(eventId), 'bid', { sessionId: idOf(sessionId), status, currentBid, nextBid, currentBidTeam: light(leader), bidsCount, lastBid: lastBid ? { teamName: lastBid.teamName, amount: lastBid.amount, timestamp: lastBid.timestamp } : null, recentBids: recentBids || [] });
  } catch (e) { /* ignore */ }
}

function emitSession(session) {
  try { const s = session.toJSON ? session.toJSON() : session; emit(idOf(s.auctionEvent), 'session', { session: s }); } catch (e) { /* ignore */ }
}
function emitPause(session) { emit(idOf(session.auctionEvent), 'pause', { sessionId: idOf(session._id), status: session.status }); }
function emitSold({ session, player, team }) {
  emit(idOf(session.auctionEvent), 'sold', {
    sessionId: idOf(session._id), price: session.currentBid,
    player: { _id: idOf(player), name: player.name, role: player.role, imageUrl: player.imageUrl },
    team: { ...light(team), remainingBudget: team.remainingBudget, playersCount: team.players?.length },
  });
}
function emitUnsold({ session, player }) {
  emit(idOf(session.auctionEvent), 'unsold', { sessionId: idOf(session._id), player: { _id: idOf(player), name: player.name, role: player.role, imageUrl: player.imageUrl } });
}
/** Something changed that clients cannot apply on their own (teams, players, event settings ...). */
function refresh(eventId, reason = 'changed') { emit(idOf(eventId), 'refresh', { reason }); }
function forgetEvent(eventId) { incCache.delete(String(eventId)); }

module.exports = {
  attach, emit, emitBid, emitSession, emitPause, emitSold, emitUnsold, refresh, forgetEvent, light,
  // test helpers
  _close: () => { io?.close(); io = null; },
  _detach: () => { const x = io; io = null; return x; },      // pretend sockets are not attached, without closing the http server
  _restore: (x) => { io = x; },
};
