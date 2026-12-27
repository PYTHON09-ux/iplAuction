const express = require('express');
const router = express.Router();
const AuctionEvent = require('../models/AuctionEvent');
const Team = require('../models/Team');
const Player = require('../models/Player');
const AuctionSession = require('../models/AuctionSession');
const auth = require('../middleware/auth');
const { uploadAuction, cloudinary } = require('../middleware/cloudinary');
const liveCache = require('../utils/liveCache');
const realtime = require('../utils/realtime');
const { teamUpload, stripServerOwned, applyTeamImages, destroyImages, uploadedIds } = require('../utils/teamImages');

/* ───────────────────────── helpers ───────────────────────── */

// Accept the image under either field name and always answer with JSON errors
const uploadImage = (req, res, next) => {
  uploadAuction.fields([{ name: 'logo', maxCount: 1 }, { name: 'image', maxCount: 1 }])(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Image upload failed' });
    next();
  });
};
const uploadedUrl = (req) => (req.files?.logo?.[0] || req.files?.image?.[0])?.path;

// Only these fields can be changed on an auction. Everything else the browser sends
// (teams, players, viewerToken, _id, timestamps ...) is ignored.
const EVENT_FIELDS = ['name', 'description', 'season', 'status', 'defaultTeamBudget', 'defaultBasePrice', 'minBidIncrement',
  'themeId', 'transitionUrl', 'categoryCapEnabled', 'categoryCaps'];
const NUMERIC = new Set(['defaultTeamBudget', 'defaultBasePrice', 'minBidIncrement']);

function pickEventFields(body = {}) {
  const out = {};
  for (const k of EVENT_FIELDS) {
    const v = body[k];
    if (v === undefined || v === null || v === 'undefined' || v === 'null') continue;
    if (NUMERIC.has(k)) {
      if (v === '') continue;
      const n = Number(v);
      if (!Number.isNaN(n)) out[k] = n;
    } else if (k === 'name') {
      const t = String(v).trim();
      if (t) out[k] = t;
    } else if (k === 'categoryCaps') {
      // FormData sends this object as a JSON string
      try { out[k] = typeof v === 'string' ? JSON.parse(v) : v; } catch { /* ignore bad input */ }
    } else {
      out[k] = typeof v === 'string' ? v : String(v);
    }
  }
  return out;
}

/* ───────────────────────── routes ───────────────────────── */

// team portal (/api/events/portal/...) and player self registration (/api/events/register/...)
router.use('/portal', require('./teamPortal'));
router.use('/register', require('./registration'));

// GET all auction events (public list)
router.get('/', async (req, res) => {
  try {
    const events = await AuctionEvent.find().sort('-createdAt')
      .populate('teams', 'name shortName color logo')
      .select('-__v');
    res.json(events);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── IMPORTANT: specific routes BEFORE /:id wildcard ──────────────────────────

// GET viewer live data for an event (public - matched by /TOKEN/live)
// Teams are sent whole, so ownerImage, iconPlayerName and iconPlayerImage reach the viewer without extra work.
router.get('/:token/live', async (req, res) => {
  try {
    const token = req.params.token.toUpperCase();
    // answers are shared for 2 seconds and thrown away the moment anything changes (see utils/liveCache.js)
    const body = await liveCache.wrap(token, 2000, async () => {
      const event = await AuctionEvent.findOne({ viewerToken: token });
      if (!event) return null;

      const [teams, players, currentSession, history] = await Promise.all([
        Team.find({ auctionEvent: event._id })
          .populate('players', 'name role soldPrice imageUrl'),
        Player.find({ auctionEvent: event._id })
          .populate('team', 'name shortName color logo'),
        AuctionSession.findOne({ auctionEvent: event._id, status: { $in: ['Active', 'Paused'] } })
          .populate('player')
          .populate('currentBidTeam', 'name shortName color logo'),
        AuctionSession.find({ auctionEvent: event._id, status: { $in: ['Sold', 'Unsold'] } })
          .populate('player', 'name role imageUrl')
          .populate('currentBidTeam', 'name shortName color logo')
          .sort('-endTime')
          .limit(20),
      ]);

      const stats = {
        total: players.length,
        sold: players.filter(p => p.status === 'Sold').length,
        unsold: players.filter(p => p.status === 'Unsold').length,
        available: players.filter(p => p.status === 'Available').length,
      };

      return {
        eventId: event._id, body: JSON.stringify({
          event: {
            name: event.name,
            season: event.season,
            description: event.description,
            logo: event.logo,
            status: event.status,
            viewerToken: event.viewerToken,
            themeId: event.themeId,
            transitionUrl: event.transitionUrl,
          },
          teams,
          players,
          currentSession,
          history,
          stats,
        })
      };
    });
    if (!body) return res.status(404).json({ error: 'Event not found' });
    res.type('application/json').send(body);
  } catch (err) {
    console.error('Live route error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT update a team: info, purse, logo, owner photo and icon player (admin only)
// Registered before the generic /:id routes.
// Files:  logo (or image), ownerImage, iconImage.   Flags: removeOwnerImage=1, removeIconPlayer=1.
router.put('/team/:teamId', auth, teamUpload, async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId);
    if (!team) { await destroyImages(uploadedIds(req)); return res.status(404).json({ error: 'Team not found' }); }

    const body = { ...req.body };
    // never take these from the browser: they are owned by the server or populated copies
    ['_id', '__v', 'createdAt', 'updatedAt', 'players', 'auctionEvent', 'remainingBudget'].forEach(k => delete body[k]);
    stripServerOwned(body);              // image urls / public ids only ever come from real uploads

    for (const [k, raw] of Object.entries(body)) {
      const path = Team.schema.path(k);
      if (!path || path.instance === 'Array') continue;
      if (raw === undefined || raw === null || raw === 'undefined' || raw === 'null') continue;
      if (raw === '' && path.instance === 'Number') continue;
      if (k === 'name' && !String(raw).trim()) continue;

      let val = raw;
      if (typeof val === 'string' && /^[\[{]/.test(val.trim())) { try { val = JSON.parse(val); } catch (e) { /* keep as text */ } }

      if (k === 'budget') {
        const nb = Number(val);
        if (Number.isNaN(nb) || nb <= 0) continue;
        const spent = (team.budget || 0) - (team.remainingBudget || 0);
        if (nb < spent) {
          await destroyImages(uploadedIds(req));
          return res.status(400).json({ error: `Budget cannot be lower than the amount already spent (${spent})` });
        }
        team.remainingBudget = nb - spent;   // keep spent amount, move the purse
        team.budget = nb;
        continue;
      }
      team.set(k, val);
    }

    const replaced = applyTeamImages(req, team);
    await team.save();
    await destroyImages(replaced);           // old images are removed only after the new state is saved
    realtime.refresh(team.auctionEvent, 'team');
    await team.populate('players', 'name role soldPrice imageUrl');
    res.json(team);
  } catch (err) {
    await destroyImages(uploadedIds(req));
    res.status(400).json({ error: err.message });
  }
});

// GET single event by ID or viewerToken (public) — wildcard, must be AFTER /live
router.get('/:idOrToken', async (req, res) => {
  try {
    const { idOrToken } = req.params;
    let event = await AuctionEvent.findById(idOrToken).catch(() => null);
    if (!event) event = await AuctionEvent.findOne({ viewerToken: idOrToken.toUpperCase() });
    if (!event) return res.status(404).json({ error: 'Auction not found' });
    await event.populate(['teams', 'players']);
    res.json(event);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create auction event (admin only)
router.post('/', auth, uploadImage, async (req, res) => {
  try {
    const data = pickEventFields(req.body);
    const url = uploadedUrl(req);
    if (url) data.logo = url;
    const event = new AuctionEvent({ ...data, createdBy: req.admin.id });
    await event.save();
    res.status(201).json(event);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT update event: info and logo (admin only)
router.put('/:id', auth, uploadImage, async (req, res) => {
  try {
    const data = pickEventFields(req.body);
    const url = uploadedUrl(req);
    if (url) data.logo = url;

    const event = await AuctionEvent.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true, runValidators: true }
    ).populate('teams', 'name shortName color logo');
    if (!event) return res.status(404).json({ error: 'Event not found' });
    realtime.forgetEvent(event._id);
    realtime.refresh(event._id, 'event');
    res.json(event);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE event (admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const event = await AuctionEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found' });
    await Player.updateMany({ auctionEvent: event._id }, { status: 'Available', soldPrice: null, team: null, auctionEvent: null });
    await Team.deleteMany({ auctionEvent: event._id });
    await AuctionSession.deleteMany({ auctionEvent: event._id });
    await event.deleteOne();
    realtime.refresh(event._id, 'event-deleted');
    res.json({ message: 'Event deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST add team to event (admin only)
router.post('/:id/teams', auth, async (req, res) => {
  try {
    const event = await AuctionEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found' });
    const budget = Number(req.body.budget) || event.defaultTeamBudget;
    const team = new Team({ ...stripServerOwned({ ...req.body }), auctionEvent: event._id, budget, remainingBudget: budget });
    await team.save();
    event.teams.push(team._id);
    await event.save();
    realtime.refresh(event._id, 'team');
    res.status(201).json(team);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// POST add player to event (admin only)
router.post('/:id/players', auth, async (req, res) => {
  try {
    const event = await AuctionEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found' });
    const player = new Player({ ...req.body, auctionEvent: event._id, basePrice: req.body.basePrice || event.defaultBasePrice });
    await player.save();
    event.players.push(player._id);
    await event.save();
    realtime.refresh(event._id, 'players');
    res.status(201).json(player);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

module.exports = router;
