const express = require('express');
const crypto = require('crypto');
const Broadcast = require('../models/Broadcast');
const AuctionEvent = require('../models/AuctionEvent');
const AuctionSession = require('../models/AuctionSession');
const Player = require('../models/Player');
const Team = require('../models/Team');
const calc = require('../utils/auctionBidCalculator');

/* Put this file in your routes folder and mount it with your admin middleware:

     app.use('/api/broadcast', require('./routes/broadcast')(require('./middleware/auth')));

   Public:      GET  /:token                      what is pinned on the screen (the viewer polls this)
   Admin:       GET  /:token/admin                same, plus the auctioneer code
                PUT  /:token                      pin something on the screen
                POST /:token/auctioneer-code      create or replace the auctioneer code
   Auctioneer:  POST /auctioneer/login            code -> event token + session key
                GET  /:token/auctioneer           marks + each team's real bid check for the player on the block
                PUT  /:token/auctioneer/out       mark a team in or out for the current player

   `:token` is the event's viewerToken. The auctioneer key is sent as "Authorization: Bearer <key>". */

const SECRET = process.env.BROADCAST_SECRET || process.env.JWT_SECRET || 'ASAhGJHVC64Dxss433';
const MODES = ['auto', 'purse', 'teams', 'event', 'sponsors', 'players', 'result'];
const PLAYERS_BY = /^(role|answer:.{1,60})$/;     // playing role, or one of the registration form questions
const KEY_HOURS = 12;

const norm = (t) => String(t || '').trim().toUpperCase();
const bearer = (req) => String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
/* behind a proxy (Railway) req.ip is the proxy, so use the forwarded address when there is one */
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip;

/* auctioneer session key: expiry + HMAC of "<eventToken>.<expiry>" (no extra packages needed) */
const sign = (eventToken, exp) => crypto.createHmac('sha256', SECRET).update(`${eventToken}.${exp}`).digest('hex');
const makeKey = (eventToken) => {
  const exp = Date.now() + KEY_HOURS * 3600 * 1000;
  return `${exp}.${sign(eventToken, exp)}`;
};
const checkKey = (eventToken, key) => {
  const [exp, sig] = String(key || '').split('.');
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(eventToken, exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const randomCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';      // no 0/O/1/I
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
  return code;
};

/* a few login attempts per address, so a code cannot be guessed */
const attempts = new Map();
const tooMany = (ip) => {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.reset < now) { attempts.set(ip, { n: 1, reset: now + 10 * 60 * 1000 }); return false; }
  a.n += 1;
  return a.n > 20;
};

const DEFAULTS = { mode: 'auto', playersBy: 'role', playersValue: '', override: false, rev: 0 };
const publicShape = (d) => ({
  mode: d.mode, playersBy: d.playersBy, playersValue: d.playersValue, override: d.override, rev: d.rev,
});
const adminShape = (d) => ({ ...publicShape(d), auctioneerCode: d.auctioneerCode || '' });

/* ───────── the same lookups /auction/bid uses, so the desk applies your real rules ───────── */

async function loadPool(auctionEvent, excludePlayerId) {
  const rows = await Player.find({
    auctionEvent: auctionEvent ?? null, status: 'Available', inAuction: { $ne: false }, _id: { $ne: excludePlayerId },
  }).select('basePrice role').lean();
  return rows.map(p => ({ price: p.basePrice || 0, role: p.role }));
}
async function loadCounts(team) {
  const rows = await Player.find({ _id: { $in: team.players } }).select('role').lean();
  return calc.countRoles(rows);
}
const loadRole = async (playerId) =>
  playerId ? (await Player.findById(playerId).select('role').lean())?.role : undefined;

/** For the player on the block: can each team place a valid next bid, and why not.
 *  Every team is run through calc.validateBid, the check that /auction/bid enforces. */
async function buildDesk(eventToken) {
  const event = await AuctionEvent.findOne({ viewerToken: eventToken })
    .select('defaultBasePrice minBidIncrement categoryCapEnabled categoryCaps').lean();
  if (!event) return null;
  const inc = calc.effectiveIncrement(event);
  const session = await AuctionSession.findOne({ auctionEvent: event._id, status: { $in: ['Active', 'Paused'] } })
    .sort('-createdAt').lean();
  if (!session) return { sessionId: null, minBidIncrement: inc, teams: [] };

  const teams = await Team.find({ auctionEvent: event._id })
    .select('name minPlayers maxPlayers players remainingBudget auctionEvent').lean();
  const pool = await loadPool(event._id, session.player);
  const playerRole = await loadRole(session.player);
  const caps = calc.getCaps(event);
  const leadId = session.currentBidTeam ? String(session.currentBidTeam) : '';
  const hasBids = (session.bids || []).length > 0;

  const rows = [];
  for (const t of teams) {
    const counts = await loadCounts(t);
    let maxBid = null;
    try {
      maxBid = calc.computeBidPower({
        remaining: t.remainingBudget, minPlayers: t.minPlayers, maxPlayers: t.maxPlayers,
        have: t.players.length, pool, caps, counts, playerRole,
      }).maxBid;
    } catch (e) { /* the row still shows the validity check below */ }

    let canBid = true;
    let reason = '';
    if (String(t._id) !== leadId) {
      /* the lowest bid this team could place now: one step above the price (the base price itself is allowed as an opening bid) */
      const tries = hasBids ? [session.currentBid + inc] : [session.currentBid, session.currentBid + inc];
      canBid = false;
      for (const amount of tries) {
        const v = calc.validateBid({ amount, team: t, event, session, pool, counts, playerRole });
        if (v.ok) { canBid = true; break; }
        reason = v.message || 'Cannot place a valid bid';
      }
    }
    rows.push({
      teamId: String(t._id), canBid, reason, maxBid,
      have: t.players.length, min: t.minPlayers, max: t.maxPlayers,
    });
  }
  return { sessionId: String(session._id), minBidIncrement: inc, teams: rows };
}

module.exports = function broadcastRoutes(requireAdmin) {
  if (typeof requireAdmin !== 'function') {
    throw new Error('broadcast routes need your admin middleware: require("./routes/broadcast")(require("./middleware/auth"))');
  }
  const router = express.Router();

  const requireAuctioneer = (req, res, next) => {
    const eventToken = norm(req.params.token);
    if (!checkKey(eventToken, bearer(req))) {
      return res.status(401).json({ error: 'Session expired, log in again' });
    }
    req.eventToken = eventToken;
    next();
  };

  /* ── auctioneer login (declared first so "auctioneer" is never read as an event token) ── */
  router.post('/auctioneer/login', async (req, res) => {
    try {
      if (tooMany(clientIp(req))) return res.status(429).json({ error: 'Too many attempts, wait a few minutes' });
      const code = norm(req.body && req.body.code);
      if (!code) return res.status(400).json({ error: 'Enter the auctioneer code' });
      const d = await Broadcast.findOne({ auctioneerCode: code });
      if (!d) return res.status(401).json({ error: 'That code is not valid' });
      res.json({ eventToken: d.eventToken, key: makeKey(d.eventToken) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  /* ── public: what the viewer page should show ── */
  router.get('/:token', async (req, res) => {
    try {
      const d = await Broadcast.findOne({ eventToken: norm(req.params.token) });
      res.json(publicShape(d || DEFAULTS));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  /* ── admin ── */
  router.get('/:token/admin', requireAdmin, async (req, res) => {
    try {
      const d = await Broadcast.findOne({ eventToken: norm(req.params.token) });
      res.json(adminShape(d || DEFAULTS));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/:token', requireAdmin, async (req, res) => {
    try {
      const eventToken = norm(req.params.token);
      const b = req.body || {};
      const set = {};
      if (b.mode !== undefined) {
        if (!MODES.includes(b.mode)) return res.status(400).json({ error: 'Unknown screen' });
        set.mode = b.mode;
      }
      if (b.playersBy !== undefined) {
        if (!PLAYERS_BY.test(String(b.playersBy))) return res.status(400).json({ error: 'Group players by role or by a form question' });
        set.playersBy = String(b.playersBy);
      }
      if (b.playersValue !== undefined) set.playersValue = String(b.playersValue).slice(0, 60);
      if (b.override !== undefined) set.override = !!b.override;

      const update = { $inc: { rev: 1 } };
      if (Object.keys(set).length) update.$set = set;
      const d = await Broadcast.findOneAndUpdate({ eventToken }, update, { upsert: true, new: true, setDefaultsOnInsert: true });
      res.json(adminShape(d));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/:token/auctioneer-code', requireAdmin, async (req, res) => {
    try {
      const eventToken = norm(req.params.token);
      for (let i = 0; i < 8; i++) {
        const code = randomCode();
        if (await Broadcast.exists({ auctioneerCode: code })) continue;
        const d = await Broadcast.findOneAndUpdate(
          { eventToken }, { $set: { auctioneerCode: code } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        return res.json(adminShape(d));
      }
      res.status(500).json({ error: 'Could not create a code, try again' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  /* ── auctioneer desk ── */
  router.get('/:token/auctioneer', requireAuctioneer, async (req, res) => {
    try {
      const d = await Broadcast.findOne({ eventToken: req.eventToken });
      let desk = null;
      let deskError = '';
      try { desk = await buildDesk(req.eventToken); } catch (e) { deskError = e.message; }
      res.json({ outSession: d ? d.outSession : '', outTeams: d ? d.outTeams : [], desk, deskError });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/:token/auctioneer/out', requireAuctioneer, async (req, res) => {
    try {
      const { sessionId, teamId, out } = req.body || {};
      if (!sessionId || !teamId) return res.status(400).json({ error: 'sessionId and teamId are required' });
      const d = (await Broadcast.findOne({ eventToken: req.eventToken })) || new Broadcast({ eventToken: req.eventToken });
      if (d.outSession !== String(sessionId)) { d.outSession = String(sessionId); d.outTeams = []; }   // a new player: start clean
      const marks = new Set(d.outTeams);
      if (out) marks.add(String(teamId)); else marks.delete(String(teamId));
      d.outTeams = [...marks];
      await d.save();                                  // does not touch `rev`, so the big screen is not reset
      res.json({ outSession: d.outSession, outTeams: d.outTeams });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};