const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const Team = require('../models/Team');
const Player = require('../models/Player');
const AuctionEvent = require('../models/AuctionEvent');
const AuctionSession = require('../models/AuctionSession');
const TeamAccess = require('../models/TeamAccess');
const auth = require('../middleware/auth');
const rateLimit = require('../utils/rateLimit');
const calc = require('../utils/auctionBidCalculator');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0 O 1 I, easy to read out loud
const SESSION_MS = 24 * 60 * 60 * 1000;

const genCode = (len = 6) => Array.from({ length: len }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
async function uniqueCode() {
  for (let i = 0; i < 10; i++) {
    const c = genCode();
    if (!(await TeamAccess.exists({ code: c }))) return c;
  }
  return genCode(8);
}

/* ───────── team session check ───────── */
async function teamAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Please log in with your team code' });
    const access = await TeamAccess.findOne({ 'sessions.token': token });
    const s = access?.sessions.find(x => x.token === token);
    if (!access || !access.enabled || !s || Date.now() - new Date(s.createdAt).getTime() > SESSION_MS) {
      return res.status(401).json({ error: 'Your session ended. Please log in again' });
    }
    req.access = access;
    req.sessionToken = token;
    next();
  } catch (err) { res.status(500).json({ error: err.message }); }
}

/* ───────── public: login with the team code ───────── */
router.post('/login', rateLimit(15, 10 * 60 * 1000), async (req, res) => {
  try {
    const code = String(req.body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) return res.status(400).json({ error: 'Enter your team code' });
    const access = await TeamAccess.findOne({ code });
    if (!access || !access.enabled) return res.status(401).json({ error: 'This code is not valid, or access is switched off' });
    const team = await Team.findById(access.team).select('name shortName color logo');
    if (!team) return res.status(401).json({ error: 'Team not found' });

    const token = crypto.randomBytes(32).toString('hex');
    const live = access.sessions.filter(s => Date.now() - new Date(s.createdAt).getTime() < SESSION_MS);
    access.sessions = [...live, { token, createdAt: new Date() }].slice(-10);
    await access.save();
    res.json({ token, team });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/logout', teamAuth, async (req, res) => {
  try {
    req.access.sessions = req.access.sessions.filter(s => s.token !== req.sessionToken);
    await req.access.save();
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ───────── team: everything the team screen needs ─────────
 * Uses the same calculator as /bid, so what the team sees is exactly what the server will accept.
 * Purse is held back only for the players still needed to reach minPlayers; maxPlayers is the cap. */
router.get('/me', teamAuth, async (req, res) => {
  try {
    const team = await Team.findById(req.access.team).populate('players', 'name role imageUrl soldPrice');
    if (!team) return res.status(404).json({ error: 'Team not found' });
    const event = await AuctionEvent.findById(team.auctionEvent)
      .select('name logo season defaultBasePrice minBidIncrement categoryCapEnabled categoryCaps');

    const [available, session] = await Promise.all([
      Player.find({ auctionEvent: team.auctionEvent, status: 'Available', inAuction: { $ne: false } })
        .select('name role basePrice imageUrl battingStyle bowlingStyle age stats auctionOrder')
        .sort('auctionOrder createdAt'),
      AuctionSession.findOne({ auctionEvent: team.auctionEvent, status: { $in: ['Active', 'Paused'] } })
        .populate('player', 'name role imageUrl basePrice stats battingStyle bowlingStyle age'),
    ]);

    const have = team.players.length;
    const liveId = session?.player?._id ? String(session.player._id) : null;
    const toPool = p => ({ price: p.basePrice || 0, role: p.role });
    const allPool = available.map(toPool);
    const otherPool = available.filter(p => String(p._id) !== liveId).map(toPool);

    const caps = calc.getCaps(event);
    const counts = calc.countRoles(team.players);
    const powerFor = playerRole => calc.computeBidPower({
      remaining: team.remainingBudget, minPlayers: team.minPlayers, maxPlayers: team.maxPlayers,
      have, pool: otherPool, caps, counts, playerRole,
    });

    const pw = powerFor(session?.player?.role);
    const { needed, requiredMore, maxBid } = pw;
    const { minToComplete, spareAfterMinimum } = calc.computeCompletion({
      remaining: team.remainingBudget, needed: requiredMore, pool: allPool, caps, counts,
    });

    const sorted = allPool.map(p => p.price).sort((a, b) => a - b);
    const spent = team.budget - team.remainingBudget;
    const squad = team.players.map(p => p.toObject()).sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0));

    let live = null;
    if (session?.player) {
      const youLead = !!session.currentBidTeam && String(session.currentBidTeam) === String(team._id);
      const nextBid = calc.computeNextBid({ session, event });
      live = {
        status: session.status,
        player: session.player,
        currentBid: session.currentBid,
        basePrice: session.basePrice,
        nextBid,
        bids: session.bids.length,
        leadingTeam: session.currentBidTeamName || null,
        youLead,
        canBid: session.status === 'Active' && !youLead && !pw.blocked && maxBid >= nextBid,
      };
    }

    res.json({
      team: { _id: team._id, name: team.name, shortName: team.shortName, color: team.color, logo: team.logo },
      event: event ? { name: event.name, logo: event.logo, season: event.season } : null,
      purse: { budget: team.budget, remaining: team.remainingBudget, spent },
      squad: { max: team.maxPlayers, min: pw.min, have, needed, requiredMore, players: squad },
      categories: ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'].map(role => {
        const max = caps?.[role] ?? null;          // null = no limit
        const have = counts[role] || 0;
        return {
          role, have, max,
          left: max === null ? null : Math.max(0, max - have),
          available: available.filter(p => p.role === role).length,
        };
      }),
      bidPower: {
        maxBid,
        reserve: pw.reserve,
        reservedSlots: pw.reservedCount,
        baseForReserve: pw.reservedCount ? Math.round(pw.reserve / pw.reservedCount) : 0,
        minToComplete,
        spareAfterMinimum,
        availableCount: available.length,
        notEnoughPlayers: calc.pickCheapest(otherPool, pw.requiredAfter, caps, counts).count < pw.requiredAfter,
        cheapestBase: sorted[0] ?? 0,
        averageBase: sorted.length ? Math.round(sorted.reduce((s, v) => s + v, 0) / sorted.length) : 0,
      },
      live,
      upcoming: available.map(p => {
        const own = powerFor(p.role);
        return { ...p.toObject(), affordable: !own.blocked && (p.basePrice || 0) <= own.maxBid };
      }),
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ───────── admin: manage the codes ───────── */
router.get('/admin/:eventId/codes', auth, async (req, res) => {
  try {
    const teams = await Team.find({ auctionEvent: req.params.eventId }).select('name shortName color logo');
    const existing = await TeamAccess.find({ team: { $in: teams.map(t => t._id) } });
    const byTeam = new Map(existing.map(a => [String(a.team), a]));
    const out = [];
    for (const t of teams) {
      let a = byTeam.get(String(t._id));
      if (!a) a = await TeamAccess.create({ team: t._id, auctionEvent: req.params.eventId, code: await uniqueCode() });
      out.push({ teamId: t._id, name: t.name, shortName: t.shortName, color: t.color, logo: t.logo, code: a.code, enabled: a.enabled, loggedIn: a.sessions.length });
    }
    res.json(out);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/admin/team/:teamId/regenerate', auth, async (req, res) => {
  try {
    const a = await TeamAccess.findOne({ team: req.params.teamId });
    if (!a) return res.status(404).json({ error: 'Open the codes list first' });
    a.code = await uniqueCode();
    a.sessions = [];                    // everybody using the old code is logged out
    await a.save();
    res.json({ teamId: a.team, code: a.code, enabled: a.enabled });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/admin/team/:teamId', auth, async (req, res) => {
  try {
    const a = await TeamAccess.findOne({ team: req.params.teamId });
    if (!a) return res.status(404).json({ error: 'Open the codes list first' });
    if (typeof req.body.enabled === 'boolean') {
      a.enabled = req.body.enabled;
      if (!a.enabled) a.sessions = [];
    }
    await a.save();
    res.json({ teamId: a.team, code: a.code, enabled: a.enabled });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;