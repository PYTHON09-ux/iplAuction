const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const AuctionSession = require('../models/AuctionSession');
const AuctionEvent = require('../models/AuctionEvent');
const AuctionRequestLog = require('../models/AuctionRequestLog');
const Player = require('../models/Player');
const Team = require('../models/Team');
const auth = require('../middleware/auth');
const calc = require('../utils/auctionBidCalculator');
const realtime = require('../utils/realtime');

AuctionRequestLog.init().catch(() => {});   // make sure the unique index exists

/* ───────────────────────── helpers ───────────────────────── */

class AuctionError extends Error {
  constructor(status, message, code, details) { super(message); this.status = status; this.code = code; this.details = details; }
}

function sendError(res, err, fallback = 500) {
  if (err instanceof AuctionError) {
    return res.status(err.status).json({ error: err.message, code: err.code, ...(err.details ? { details: err.details } : {}) });
  }
  if (err?.name === 'CastError' || err?.name === 'ValidationError') return res.status(400).json({ error: err.message });
  return res.status(fallback).json({ error: err.message });
}

const assertId = (v, name) => {
  if (!mongoose.isValidObjectId(v)) throw new AuctionError(400, `${name} is missing or invalid`, 'INVALID_ID');
};

/** Runs `work(session)` in a transaction. Transient conflicts are retried by the driver,
 *  so `work` must re-read everything it needs and keep no state outside itself. */
async function runTx(work) {
  const s = await mongoose.startSession();
  try {
    let out;
    await s.withTransaction(async () => { out = await work(s); },
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    return out;
  } finally { await s.endSession(); }
}

/** Idempotency: the same requestId on the same route can only be processed once. */
async function claimRequest(requestId, route, s) {
  if (requestId === undefined || requestId === null || requestId === '') return;
  if (typeof requestId !== 'string' || requestId.length > 100) {
    throw new AuctionError(400, 'requestId must be a string of up to 100 characters', 'INVALID_REQUEST_ID');
  }
  try { await AuctionRequestLog.create([{ key: `${route}:${requestId}` }], { session: s }); }
  catch (e) {
    if (e?.code === 11000) throw new AuctionError(409, 'This request was already processed', 'DUPLICATE_REQUEST');
    throw e;
  }
}

const loadEvent = (session, team, s) => {
  const id = session.auctionEvent?._id || session.auctionEvent || team?.auctionEvent;
  return id ? AuctionEvent.findById(id).select('defaultBasePrice minBidIncrement').session(s).lean() : null;
};

/** Base prices of every other eligible player (still Available AND going to be auctioned: inAuction is not false).
 *  The player on the block is excluded because
 *  winning them is exactly what the bid is for. Same pool rule the team portal uses. */
async function loadPool(auctionEvent, excludePlayerId, s) {
  const rows = await Player.find({ auctionEvent: auctionEvent ?? null, status: 'Available', inAuction: { $ne: false }, _id: { $ne: excludePlayerId } })
    .select('basePrice').session(s).lean();
  return rows.map(p => p.basePrice || 0);
}

const recent = (bids) => (bids || []).slice(-5).map(b => ({ team: b.team, teamName: b.teamName, amount: b.amount, timestamp: b.timestamp }));

/** Tell every connected viewer / team / admin screen about the new bid state (best effort, never throws). */
function broadcastBid(doc) {
  realtime.emitBid({
    eventId: doc.auctionEvent, sessionId: doc._id, status: doc.status, currentBid: doc.currentBid, basePrice: doc.basePrice,
    leader: doc.currentBidTeam, bidsCount: doc.bids.length, lastBid: doc.bids[doc.bids.length - 1], recentBids: recent(doc.bids),
  });
}

/* ───────────────────────── read-only routes (unchanged) ───────────────────────── */

router.get('/current', async (req, res) => {
  try {
    const { auctionEvent } = req.query;
    const filter = { status: { $in: ['Active', 'Paused'] } };
    if (auctionEvent) filter.auctionEvent = auctionEvent;
    const session = await AuctionSession.findOne(filter)
      .populate('player').populate('currentBidTeam', 'name shortName color logo').sort('-createdAt');
    res.json(session);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/history', async (req, res) => {
  try {
    const { auctionEvent } = req.query;
    const filter = { status: { $in: ['Sold', 'Unsold'] } };
    if (auctionEvent) filter.auctionEvent = auctionEvent;
    const sessions = await AuctionSession.find(filter)
      .populate('player', 'name role imageUrl').populate('currentBidTeam', 'name shortName color logo')
      .sort('-createdAt');
    res.json(sessions);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/stats', async (req, res) => {
  try {
    const { auctionEvent } = req.query;
    const filter = auctionEvent ? { auctionEvent } : {};
    const [total, sold, unsold, available, teams] = await Promise.all([
      Player.countDocuments(filter),
      Player.countDocuments({ ...filter, status: 'Sold' }),
      Player.countDocuments({ ...filter, status: 'Unsold' }),
      Player.countDocuments({ ...filter, status: 'Available' }),
      Team.find(filter),
    ]);
    const totalBudgetSpent = teams.reduce((s, t) => s + (t.budget - t.remainingBudget), 0);
    const highestSale = await Player.findOne({ ...filter, status: 'Sold' }).sort('-soldPrice').populate('team', 'name shortName color logo');
    res.json({ totalPlayers: total, soldPlayers: sold, unsoldPlayers: unsold, availablePlayers: available, totalBudgetSpent, highestSale, teamCount: teams.length });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ───────────────────────── start (unchanged) ───────────────────────── */

router.post('/start', auth, async (req, res) => {
  try {
    const { playerId, auctionEvent } = req.body;
    const filter = { status: { $in: ['Active', 'Paused'] } };
    if (auctionEvent) filter.auctionEvent = auctionEvent;
    const existing = await AuctionSession.findOne(filter);
    if (existing) return res.status(400).json({ error: 'An auction is already active. Close it first.' });
    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });
    if (player.status !== 'Available') return res.status(400).json({ error: 'Player is not available for auction' });
    const session = new AuctionSession({ player: playerId, auctionEvent: auctionEvent || null, currentBid: player.basePrice, basePrice: player.basePrice, status: 'Active' });
    await session.save();
    const populated = await session.populate('player');
    realtime.emitSession(populated);
    res.status(201).json(populated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

/* ───────────────────────── bid ─────────────────────────
 * Body: { sessionId, teamId, amount, expectedCurrentBid?, requestId? }
 * (defaultBasePrice in the body is ignored now: the reserve comes from real player prices) */
router.post('/bid', auth, async (req, res) => {
  try {
    const { sessionId, teamId, amount, expectedCurrentBid, requestId } = req.body;
    assertId(sessionId, 'sessionId'); assertId(teamId, 'teamId');

    const out = await runTx(async (s) => {
      await claimRequest(requestId, 'bid', s);

      const session = await AuctionSession.findById(sessionId).session(s);
      if (!session || session.status !== 'Active') throw new AuctionError(400, 'No active auction session', 'NO_ACTIVE_SESSION');

      const team = await Team.findById(teamId).session(s);
      if (!team) throw new AuctionError(404, 'Team not found', 'TEAM_NOT_FOUND');
      if (session.auctionEvent && team.auctionEvent && String(session.auctionEvent) !== String(team.auctionEvent)) {
        throw new AuctionError(400, 'This team is not part of the running auction', 'WRONG_EVENT');
      }

      const [event, poolPrices] = await Promise.all([loadEvent(session, team, s), loadPool(team.auctionEvent, session.player, s)]);
      const v = calc.validateBid({ amount, expectedCurrentBid, team, event, session, poolPrices });
      if (!v.ok) throw new AuctionError(v.status, v.message, v.code, v.details);

      // Compare-and-set: only succeeds if nobody has bid / undone since we read the session.
      const updated = await AuctionSession.findOneAndUpdate(
        { _id: session._id, status: 'Active', currentBid: session.currentBid,
          currentBidTeam: session.currentBidTeam ?? null, bids: { $size: session.bids.length } },
        { $push: { bids: { team: team._id, teamName: team.name, amount: v.amount } },
          $set: { currentBid: v.amount, currentBidTeam: team._id, currentBidTeamName: team.name } },
        { new: true, session: s });
      if (!updated) throw new AuctionError(409, 'Another bid was placed first. Review the current price and bid again', 'STALE_BID');
      return { id: updated._id, updated, team, event };
    });

    // announce straight from the data we already have: viewers see the bid the moment it is saved
    const u = out.updated;
    realtime.emitBid({ eventId: u.auctionEvent, sessionId: out.id, status: u.status, currentBid: u.currentBid, basePrice: u.basePrice, leader: out.team, bidsCount: u.bids.length, lastBid: u.bids[u.bids.length - 1], recentBids: recent(u.bids), event: out.event });
    res.json(await AuctionSession.findById(out.id).populate(['player', 'currentBidTeam']));
  } catch (err) { sendError(res, err, 400); }
});

/* ───────────────────────── sold ─────────────────────────
 * Session, player, purse and roster change together or not at all. */
router.post('/sold', auth, async (req, res) => {
  try {
    const { sessionId, requestId } = req.body;
    assertId(sessionId, 'sessionId');

    const out = await runTx(async (s) => {
      await claimRequest(requestId, 'sold', s);

      const session = await AuctionSession.findById(sessionId).session(s);
      if (!session || session.status !== 'Active') throw new AuctionError(400, 'No active session', 'NO_ACTIVE_SESSION');
      if (!session.currentBidTeam) throw new AuctionError(400, 'No bids placed. Mark as Unsold instead.', 'NO_BIDS');
      const price = calc.toMoney(session.currentBid);
      if (price === null) throw new AuctionError(500, 'The current bid is not a valid amount', 'BAD_PRICE');

      // 1. close the session (only one request can win this)
      const closed = await AuctionSession.findOneAndUpdate(
        { _id: session._id, status: 'Active', currentBid: session.currentBid, currentBidTeam: session.currentBidTeam, bids: { $size: session.bids.length } },
        { $set: { status: 'Sold', endTime: new Date() } }, { new: true, session: s });
      if (!closed) throw new AuctionError(409, 'The auction changed while selling. Reload and try again', 'STALE_SESSION');

      // 2. the player can only go from Available to Sold once
      const player = await Player.findOneAndUpdate(
        { _id: session.player, status: 'Available' },
        { $set: { status: 'Sold', soldPrice: price, team: session.currentBidTeam } }, { new: true, session: s });
      if (!player) throw new AuctionError(409, 'This player is no longer available', 'PLAYER_NOT_AVAILABLE');

      // 3. the purse, the free slot and "not already in the roster" are checked in the same write
      const team = await Team.findOneAndUpdate(
        { _id: session.currentBidTeam, remainingBudget: { $gte: price - 0.005 }, players: { $ne: player._id },
          $expr: { $lt: [{ $size: '$players' }, '$maxPlayers'] } },
        { $inc: { remainingBudget: -price }, $addToSet: { players: player._id } }, { new: true, session: s });
      if (!team) {
        const t = await Team.findById(session.currentBidTeam).session(s);
        if (!t) throw new AuctionError(404, 'Team not found', 'TEAM_NOT_FOUND');
        if (t.players.some(p => String(p) === String(player._id))) throw new AuctionError(409, 'Player is already in this squad', 'DUPLICATE_ROSTER');
        if (t.players.length >= t.maxPlayers) throw new AuctionError(409, `${t.name} already has a full squad`, 'SQUAD_FULL');
        throw new AuctionError(409, `${t.name} does not have enough purse for this bid`, 'INSUFFICIENT_PURSE');
      }

      // 4. final guard: after this sale the team must still be able to reach its MINIMUM squad
      const { min } = calc.squadRules(team);
      const requiredMore = Math.max(0, min - team.players.length);        // only the MINIMUM squad must stay affordable
      const pool = await loadPool(team.auctionEvent, player._id, s);
      const reserve = calc.cheapestSum(pool, Math.min(requiredMore, pool.length));
      if (team.remainingBudget < reserve - 0.005) {
        throw new AuctionError(409, `${team.name} could not reach its minimum squad of ${min} after this sale. Undo the bid or lower the price`,
          'SQUAD_NOT_COMPLETABLE', { remainingAfter: team.remainingBudget, minToComplete: reserve, minPlayers: min });
      }
      return { session: closed, player, team };
    });

    realtime.emitSold(out);
    res.json(out);
  } catch (err) { sendError(res, err, 500); }
});

/* ───────────────────────── unsold ───────────────────────── */
router.post('/unsold', auth, async (req, res) => {
  try {
    const { sessionId, requestId } = req.body;
    assertId(sessionId, 'sessionId');

    const out = await runTx(async (s) => {
      await claimRequest(requestId, 'unsold', s);
      const session = await AuctionSession.findOneAndUpdate(
        { _id: sessionId, status: { $in: ['Active', 'Paused'] } },
        { $set: { status: 'Unsold', endTime: new Date() } }, { new: true, session: s });
      if (!session) throw new AuctionError(400, 'No active session', 'NO_ACTIVE_SESSION');
      const player = await Player.findOneAndUpdate(
        { _id: session.player, status: 'Available' }, { $set: { status: 'Unsold' } }, { new: true, session: s });
      if (!player) throw new AuctionError(409, 'This player is no longer available', 'PLAYER_NOT_AVAILABLE');
      return { session, player };
    });
    realtime.emitUnsold(out);
    res.json(out);
  } catch (err) { sendError(res, err, 500); }
});

/* ───────────────────────── pause / resume ─────────────────────────
 * Only toggles a live session. Before, a Sold or Unsold session could be flipped back to Active. */
router.post('/pause', auth, async (req, res) => {
  try {
    const { sessionId } = req.body;
    assertId(sessionId, 'sessionId');
    const session = await AuctionSession.findById(sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!['Active', 'Paused'].includes(session.status)) return res.status(400).json({ error: 'This auction is already closed' });
    const next = session.status === 'Active' ? 'Paused' : 'Active';
    const updated = await AuctionSession.findOneAndUpdate({ _id: sessionId, status: session.status }, { $set: { status: next } }, { new: true });
    if (!updated) return res.status(409).json({ error: 'The auction changed. Try again', code: 'STALE_SESSION' });
    realtime.emitPause(updated);
    res.json(updated);
  } catch (err) { sendError(res, err, 500); }
});

/* ───────────────────────── undo last bid ─────────────────────────
 * Body: { sessionId, expectedBids?, requestId? }  (expectedBids = bid count the admin screen is looking at) */
router.post('/undo-bid', auth, async (req, res) => {
  try {
    const { sessionId, expectedBids, requestId } = req.body;
    assertId(sessionId, 'sessionId');

    const id = await runTx(async (s) => {
      await claimRequest(requestId, 'undo-bid', s);
      const session = await AuctionSession.findById(sessionId).session(s);
      if (!session || session.status !== 'Active') throw new AuctionError(400, 'No active session', 'NO_ACTIVE_SESSION');
      if (session.bids.length === 0) throw new AuctionError(400, 'No bids to undo', 'NO_BIDS');
      if (expectedBids !== undefined && expectedBids !== null && Number(expectedBids) !== session.bids.length) {
        throw new AuctionError(409, 'The bids changed. Review them and try again', 'STALE_BID', { bids: session.bids.length });
      }
      const prev = session.bids[session.bids.length - 2];
      const updated = await AuctionSession.findOneAndUpdate(
        { _id: session._id, status: 'Active', bids: { $size: session.bids.length }, currentBid: session.currentBid },
        { $pop: { bids: 1 },
          $set: prev
            ? { currentBid: prev.amount, currentBidTeam: prev.team, currentBidTeamName: prev.teamName }
            : { currentBid: session.basePrice, currentBidTeam: null, currentBidTeamName: null } },
        { new: true, session: s });
      if (!updated) throw new AuctionError(409, 'The bids changed. Review them and try again', 'STALE_BID');
      return updated._id;
    });
    const doc = await AuctionSession.findById(id).populate(['player', 'currentBidTeam']);
    broadcastBid(doc);
    res.json(doc);
  } catch (err) { sendError(res, err, 500); }
});

/* ───────────────────────── bid-batch ─────────────────────────
 * Body: { sessionId, ops, expectedBids?, requestId? }. Same partial behaviour as before:
 * operations before the first failing one are kept. Every bid goes through the same calculator. */
router.post('/bid-batch', auth, async (req, res) => {
  try {
    const { sessionId, ops, expectedBids, requestId } = req.body;
    assertId(sessionId, 'sessionId');
    if (!Array.isArray(ops) || ops.length === 0) return res.status(400).json({ error: 'No operations to apply' });
    if (ops.length > 200) return res.status(400).json({ error: 'Too many operations in one request (max 200)' });
    for (const o of ops) if (o?.type === 'bid') assertId(o.teamId, 'teamId');

    const out = await runTx(async (s) => {
      await claimRequest(requestId, 'bid-batch', s);

      const session = await AuctionSession.findById(sessionId).session(s);
      if (!session || session.status !== 'Active') throw new AuctionError(400, 'No active auction session', 'NO_ACTIVE_SESSION');
      if (expectedBids !== undefined && expectedBids !== null && Number(expectedBids) !== session.bids.length) {
        throw new AuctionError(409, 'The bids changed. Review them and try again', 'STALE_BID', { bids: session.bids.length });
      }

      const teamIds = [...new Set(ops.filter(o => o.type === 'bid').map(o => String(o.teamId)))];
      const teams = await Team.find({ _id: { $in: teamIds } }).select('name shortName color logo minPlayers maxPlayers players remainingBudget auctionEvent').session(s);
      const byId = new Map(teams.map(t => [String(t._id), t]));
      const event = await loadEvent(session, teams[0], s);
      const pools = new Map();

      // working copy of the session; nothing is written until the loop ends
      const live = {
        status: 'Active', basePrice: session.basePrice, currentBid: session.currentBid,
        currentBidTeam: session.currentBidTeam ?? null, currentBidTeamName: session.currentBidTeamName ?? null,
        bids: session.bids.map(b => b.toObject()),
      };

      let applied = 0, failure = null;
      for (const op of ops) {
        if (op?.type === 'undo') {
          if (live.bids.length === 0) { failure = { status: 400, message: 'No bids to undo', code: 'NO_BIDS' }; break; }
          live.bids.pop();
          const last = live.bids[live.bids.length - 1];
          if (last) Object.assign(live, { currentBid: last.amount, currentBidTeam: last.team, currentBidTeamName: last.teamName });
          else Object.assign(live, { currentBid: live.basePrice, currentBidTeam: null, currentBidTeamName: null });
        } else {
          const team = byId.get(String(op?.teamId));
          if (!team) { failure = { status: 404, message: 'Team not found', code: 'TEAM_NOT_FOUND' }; break; }
          const key = String(team.auctionEvent ?? '');
          if (!pools.has(key)) pools.set(key, await loadPool(team.auctionEvent, session.player, s));
          const v = calc.validateBid({ amount: op.amount, team, event, session: live, poolPrices: pools.get(key) });
          if (!v.ok) { failure = { status: v.status, message: v.message, code: v.code, details: v.details }; break; }
          live.bids.push({ team: team._id, teamName: team.name, amount: v.amount });
          Object.assign(live, { currentBid: v.amount, currentBidTeam: team._id, currentBidTeamName: team.name });
        }
        applied++;
      }

      if (applied) {
        const done = await AuctionSession.findOneAndUpdate(
          { _id: session._id, status: 'Active', currentBid: session.currentBid, currentBidTeam: session.currentBidTeam ?? null, bids: { $size: session.bids.length } },
          { $set: { bids: live.bids, currentBid: live.currentBid, currentBidTeam: live.currentBidTeam, currentBidTeamName: live.currentBidTeamName } },
          { new: true, session: s });
        if (!done) throw new AuctionError(409, 'The auction changed while applying the bids. Review them and try again', 'STALE_BID');
      }
      return {
        applied, failure, currentBid: live.currentBid, bids: live.bids.length,
        leaderId: live.currentBidTeam, leader: byId.get(String(live.currentBidTeam)) || null,
        lastBid: live.bids[live.bids.length - 1] || null, recent: live.bids.slice(-5), basePrice: session.basePrice, eventId: session.auctionEvent, event,
      };
    });

    if (out.applied) {                       // operations before a failure were kept, so they are broadcast too
      let leader = out.leader;
      if (!leader && out.leaderId) leader = await Team.findById(out.leaderId).select('name shortName color logo').lean();
      realtime.emitBid({ eventId: out.eventId, sessionId, currentBid: out.currentBid, basePrice: out.basePrice, leader, bidsCount: out.bids, lastBid: out.lastBid, recentBids: recent(out.recent), event: out.event });
    }
    if (out.failure) {
      const f = out.failure;
      return res.status(f.status).json({ error: f.message, code: f.code, ...(f.details ? { details: f.details } : {}), applied: out.applied });
    }
    res.json({ ok: true, applied: out.applied, currentBid: out.currentBid, bids: out.bids });
  } catch (err) { sendError(res, err, 400); }
});

/* ───────────────────────── reset one player ─────────────────────────
 * Refunds only when the player really is in that team's roster, so a repeated reset can never pay twice. */
router.post('/reset-player', auth, async (req, res) => {
  try {
    const { playerId, requestId } = req.body;
    assertId(playerId, 'playerId');

    const out = await runTx(async (s) => {
      await claimRequest(requestId, 'reset-player', s);

      const p0 = await Player.findById(playerId).session(s);
      if (!p0) throw new AuctionError(404, 'Player not found', 'PLAYER_NOT_FOUND');
      if (await AuctionSession.exists({ player: p0._id, status: { $in: ['Active', 'Paused'] } }).session(s)) {
        throw new AuctionError(409, 'This player is on the block right now. Mark the auction Sold or Unsold first', 'PLAYER_ON_BLOCK');
      }

      let refunded = 0, refundedTeam = null, warning = null;
      if (p0.team) {
        let amount = Number(p0.soldPrice) || 0;
        if (!amount) {
          const lastSale = await AuctionSession.findOne({ player: p0._id, status: 'Sold' }).sort('-createdAt').session(s);
          amount = Number(lastSale?.currentBid) || 0;
        }
        if (!Number.isFinite(amount) || amount < 0) throw new AuctionError(500, 'Sale price is invalid', 'BAD_PRICE');

        const t0 = await Team.findById(p0.team).session(s);
        if (t0 && t0.players.some(id => String(id) === String(p0._id))) {
          const restored = calc.r2(Math.min(t0.budget, (t0.remainingBudget || 0) + amount));
          const team = await Team.findOneAndUpdate(
            { _id: t0._id, players: p0._id, remainingBudget: t0.remainingBudget },
            { $set: { remainingBudget: restored }, $pull: { players: p0._id } }, { new: true, session: s });
          if (!team) throw new AuctionError(409, 'The team changed while resetting. Try again', 'STALE_TEAM');
          refunded = calc.r2(restored - (t0.remainingBudget || 0));
          refundedTeam = { _id: team._id, name: team.name, shortName: team.shortName, remainingBudget: team.remainingBudget };
        } else {
          warning = 'Player was not in the team roster, so nothing was refunded';
        }
      }

      await Team.updateMany({ players: p0._id }, { $pull: { players: p0._id } }, { session: s });   // safety net
      await AuctionSession.deleteMany({ player: p0._id }, { session: s });
      const player = await Player.findOneAndUpdate({ _id: p0._id },
        { $set: { status: 'Available', soldPrice: null, team: null } }, { new: true, session: s });
      return { player, refunded, refundedTeam, warning };
    });

    const { player, refunded, refundedTeam, warning } = out;
    realtime.refresh(player.auctionEvent, 'player-reset');
    res.json({
      ...player.toObject(), refunded, refundedTeam, ...(warning ? { warning } : {}),
      message: refunded && refundedTeam ? `${player.name} reset. ${refundedTeam.name} got ₹${refunded.toLocaleString()} back` : `${player.name} reset`,
    });
  } catch (err) { sendError(res, err, 500); }
});

/* ───────────────────────── bid-power (admin screen) ─────────────────────────
 * Each team's real highest bid for the player on the block, from the SAME calculator /bid enforces.
 * Purses and the player pool do not change while one player is on the block, so the screen can fetch
 * this once per player and still bid instantly. Query: ?auctionEvent=<id>&sessionId=<id> (both optional). */
router.get('/bid-power', auth, async (req, res) => {
  try {
    const { auctionEvent, sessionId } = req.query;
    if (auctionEvent) assertId(auctionEvent, 'auctionEvent');
    let session = null;
    if (sessionId) {
      assertId(sessionId, 'sessionId');
      session = await AuctionSession.findById(sessionId).lean();
    } else {
      const f = { status: { $in: ['Active', 'Paused'] } };
      if (auctionEvent) f.auctionEvent = auctionEvent;
      session = await AuctionSession.findOne(f).sort('-createdAt').lean();
    }
    const eventId = auctionEvent || session?.auctionEvent || null;
    const teams = await Team.find(eventId ? { auctionEvent: eventId } : {})
      .select('minPlayers maxPlayers players remainingBudget auctionEvent').lean();
    const event = await loadEvent(session || {}, teams[0], null);

    const pools = new Map();
    const out = [];
    for (const t of teams) {
      const key = String(t.auctionEvent ?? '');
      if (!pools.has(key)) pools.set(key, await loadPool(t.auctionEvent, session?.player ?? null, null));
      const pw = calc.computeBidPower({
        remaining: t.remainingBudget, minPlayers: t.minPlayers, maxPlayers: t.maxPlayers,
        have: t.players.length, poolPrices: pools.get(key),
      });
      out.push({
        teamId: t._id, have: t.players.length, min: pw.min, max: pw.max, needed: pw.needed,
        requiredMore: pw.requiredMore, requiredAfter: pw.requiredAfter, reserve: pw.reserve,
        maxBid: pw.maxBid, notEnoughPlayers: pw.notEnoughPlayers,
      });
    }
    res.json({ sessionId: session?._id || null, minBidIncrement: calc.effectiveIncrement(event), teams: out });
  } catch (err) { sendError(res, err, 500); }
});

module.exports = router;
