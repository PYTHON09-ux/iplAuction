const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const AuctionEvent = require('../models/AuctionEvent');
const Player = require('../models/Player');
const RegistrationLink = require('../models/RegistrationLink');
const PlayerRegistration = require('../models/PlayerRegistration');
const auth = require('../middleware/auth');
const rateLimit = require('../utils/rateLimit');
const { uploadAuction } = require('../middleware/cloudinary');
const { lookupStats } = require('../services/cricheroes');
const email = require('../services/email');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROLES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];
const BATTING = ['Right-Hand', 'Left-Hand'];
const JERSEY_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const genToken = (len = 8) => Array.from({ length: len }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
async function uniqueToken() {
  for (let i = 0; i < 10; i++) {
    const t = genToken();
    // must also differ from every auction viewer token, both live on /viewer/<token>
    if (!(await RegistrationLink.exists({ token: t })) && !(await AuctionEvent.exists({ viewerToken: t }))) return t;
  }
  return genToken(8);
}
async function ensureLink(eventId) {
  let link = await RegistrationLink.findOne({ auctionEvent: eventId });
  if (!link) link = await RegistrationLink.create({ auctionEvent: eventId, token: await uniqueToken() });
  if (link.token.length !== 8) { link.token = await uniqueToken(); await link.save(); }   // links made earlier were longer
  return link;
}

const num = (v, d = 0) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const clean = (v, max) => String(v || '').trim().slice(0, max);

const uploadPhoto = (req, res, next) => {
  uploadAuction.fields([{ name: 'image', maxCount: 1 }, { name: 'photo', maxCount: 1 }])(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Photo upload failed' });
    next();
  });
};
const photoFile = (req) => req.files?.image?.[0] || req.files?.photo?.[0];

/* creates the real Player from a registration (admin can override base price, stats ...) */
async function createPlayer(reg, event, o = {}) {
  const count = await Player.countDocuments({ auctionEvent: event._id });
  const s = { ...(reg.toObject().stats || {}), ...(o.stats || {}) };
  const player = await Player.create({
    name: clean(o.name, 60) || reg.name,
    role: ROLES.includes(o.role) ? o.role : reg.role,
    basePrice: o.basePrice !== undefined && o.basePrice !== '' ? num(o.basePrice) : (event.defaultBasePrice || 0),
    battingStyle: reg.battingStyle,
    bowlingStyle: reg.bowlingStyle,
    nationality: reg.nationality,
    age: reg.age,
    jerseyNumber: reg.jerseyNumber,
    stats: { matches: num(s.matches), runs: num(s.runs), wickets: num(s.wickets), average: num(s.average) },
    imageUrl: reg.imageUrl,
    imagePublicId: reg.imagePublicId,
    auctionEvent: event._id,
    auctionOrder: count + 1,
  });
  await AuctionEvent.findByIdAndUpdate(event._id, { $addToSet: { players: player._id } });
  return player;
}

/* ───────────── emails to the player ───────────── */

const DEFAULT_REGISTER = 'Hi {name},\n\nYour player registration for {event} is received. The organisers will confirm it shortly.\n\nThank you!';
const DEFAULT_APPROVE = 'Hi {name},\n\nYou are now in the {event} player list. All the best!';
const SUBJECT_REGISTER = 'Registration received: {event}';
const SUBJECT_APPROVE = 'You are in the player list: {event}';

// sends one email and writes the result on the registration, so the admin can see it
async function sendOne(reg, link, event, kind) {
  const entry = { channel: 'email', kind, status: 'sent', at: new Date() };
  try {
    if (!reg.email) throw new Error('This player has no email address');
    const vars = { name: reg.name, event: event.name };
    const approved = kind === 'approved';
    const body = approved ? (link.approveTemplate || DEFAULT_APPROVE) : (link.registerTemplate || DEFAULT_REGISTER);
    const subject = email.render(approved ? SUBJECT_APPROVE : SUBJECT_REGISTER, vars);
    const r = await email.sendEmail(reg.email, subject, email.render(body, vars));
    entry.sid = r.id;
  } catch (e) {
    entry.status = 'failed';
    entry.error = String(e.message || 'Failed').slice(0, 200);
  }
  await PlayerRegistration.updateOne({ _id: reg._id }, { $push: { notifications: entry } });
  return entry;
}

// the automatic emails; never blocks or breaks the registration itself
async function notify(reg, event, kind) {
  try {
    if (!email.status().configured || !reg.email) return;
    const link = await RegistrationLink.findOne({ auctionEvent: reg.auctionEvent });
    if (!link) return;
    if (kind === 'registered' && link.emailOnRegister) await sendOne(reg, link, event, 'registered');
    if (kind === 'approved' && link.emailOnApprove) await sendOne(reg, link, event, 'approved');
  } catch (e) { console.error('Registration email error:', e.message); }
}

/* ───────────── public (the link players open) ───────────── */

router.get('/public/:token', async (req, res) => {
  try {
    const link = await RegistrationLink.findOne({ token: String(req.params.token).toUpperCase() });
    if (!link) return res.status(404).json({ error: 'This registration link is not valid' });
    const event = await AuctionEvent.findById(link.auctionEvent).select('name logo season description defaultBasePrice');
    if (!event) return res.status(404).json({ error: 'Auction not found' });
    res.json({
      enabled: link.enabled,
      jerseySizes: JERSEY_SIZES,
      event: { name: event.name, logo: event.logo, season: event.season, description: event.description },
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/public/:token', rateLimit(12, 60 * 60 * 1000), uploadPhoto, async (req, res) => {
  try {
    const link = await RegistrationLink.findOne({ token: String(req.params.token).toUpperCase() });
    if (!link) return res.status(404).json({ error: 'This registration link is not valid' });
    if (!link.enabled) return res.status(403).json({ error: 'Registration is closed right now' });
    const event = await AuctionEvent.findById(link.auctionEvent);
    if (!event) return res.status(404).json({ error: 'Auction not found' });

    const b = req.body;
    const name = clean(b.name, 60);
    if (!name) return res.status(400).json({ error: 'Please enter your name' });
    const motherName = clean(b.motherName, 60);
    if (motherName.length < 2) return res.status(400).json({ error: "Please enter your mother's name" });
    const mobile = String(b.mobile || '').replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(mobile)) return res.status(400).json({ error: 'Enter a valid 10 digit mobile number' });
    const mail = clean(b.email, 120).toLowerCase();
    if (!EMAIL_RE.test(mail)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (!ROLES.includes(b.role)) return res.status(400).json({ error: 'Choose your playing role' });
    const sizeIn = String(b.jerseySize || '').trim().toUpperCase();
    const jerseySize = JERSEY_SIZES.includes(sizeIn) ? sizeIn : '';
    // to make the jersey size mandatory, uncomment the next line:
    // if (!jerseySize) return res.status(400).json({ error: 'Choose your jersey size' });
    const file = photoFile(req);
    if (!file) return res.status(400).json({ error: 'Please add your photo' });

    const dup = await PlayerRegistration.findOne({ auctionEvent: event._id, mobile, status: { $ne: 'Rejected' } });
    if (dup) return res.status(409).json({ error: 'This mobile number is already registered' });

    const age = Math.min(70, Math.max(8, num(b.age, 22)));
    const reg = await PlayerRegistration.create({
      auctionEvent: event._id,
      name,
      motherName,
      mobile,
      email: mail,
      role: b.role,
      battingStyle: BATTING.includes(b.battingStyle) ? b.battingStyle : 'Right-Hand',
      bowlingStyle: clean(b.bowlingStyle, 30) || 'Right-Arm',
      nationality: clean(b.nationality, 30) || 'Indian',
      age,
      jerseyNumber: b.jerseyNumber === '' || b.jerseyNumber === undefined ? null : Math.min(999, Math.max(0, num(b.jerseyNumber))),
      jerseySize,
      imageUrl: file.path,
      imagePublicId: file.filename || file.public_id || '',
    });

    if (link.autoApprove) {
      const player = await createPlayer(reg, event);
      reg.status = 'Approved';
      reg.player = player._id;
      await reg.save();
      setImmediate(() => notify(reg, event, 'registered'));
      return res.status(201).json({ ok: true, status: 'Approved' });
    }
    setImmediate(() => notify(reg, event, 'registered'));
    res.status(201).json({ ok: true, status: 'Pending' });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

/* ───────────── admin ───────────── */

const linkJson = async (link) => {
  const counts = await PlayerRegistration.aggregate([
    { $match: { auctionEvent: link.auctionEvent } },
    { $group: { _id: '$status', n: { $sum: 1 } } },
  ]);
  const c = { Pending: 0, Approved: 0, Rejected: 0 };
  counts.forEach(x => { c[x._id] = x.n; });
  return {
    token: link.token, enabled: link.enabled, autoApprove: link.autoApprove, counts: c,
    emailOnRegister: link.emailOnRegister !== false, emailOnApprove: link.emailOnApprove !== false,
    registerTemplate: link.registerTemplate || '', approveTemplate: link.approveTemplate || '',
    defaults: { register: DEFAULT_REGISTER, approve: DEFAULT_APPROVE },
    email: email.status(),
  };
};

router.get('/admin/:eventId/link', auth, async (req, res) => {
  try { res.json(await linkJson(await ensureLink(req.params.eventId))); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/admin/:eventId/link', auth, async (req, res) => {
  try {
    const link = await ensureLink(req.params.eventId);
    if (typeof req.body.enabled === 'boolean') link.enabled = req.body.enabled;
    if (typeof req.body.autoApprove === 'boolean') link.autoApprove = req.body.autoApprove;
    ['emailOnRegister', 'emailOnApprove'].forEach(k => { if (typeof req.body[k] === 'boolean') link[k] = req.body[k]; });
    ['registerTemplate', 'approveTemplate'].forEach(k => { if (typeof req.body[k] === 'string') link[k] = req.body[k].trim().slice(0, 1000); });
    await link.save();
    res.json(await linkJson(link));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// new token: the old link stops working at once
router.post('/admin/:eventId/link/reset', auth, async (req, res) => {
  try {
    const link = await ensureLink(req.params.eventId);
    link.token = await uniqueToken();
    await link.save();
    res.json(await linkJson(link));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/admin/:eventId/list', auth, async (req, res) => {
  try {
    const filter = { auctionEvent: req.params.eventId };
    if (req.query.status) filter.status = req.query.status;
    res.json(await PlayerRegistration.find(filter).sort('-createdAt'));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/admin/registration/:id/approve', auth, async (req, res) => {
  try {
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    if (reg.status === 'Approved') return res.status(400).json({ error: 'Already approved' });
    const event = await AuctionEvent.findById(reg.auctionEvent);
    if (!event) return res.status(404).json({ error: 'Auction not found' });

    const player = await createPlayer(reg, event, req.body || {});
    reg.status = 'Approved';
    reg.player = player._id;
    if (req.body?.stats) {
      reg.stats = { matches: num(req.body.stats.matches), runs: num(req.body.stats.runs), wickets: num(req.body.stats.wickets), average: num(req.body.stats.average) };
      if (reg.statsSource === 'none') reg.statsSource = 'admin';
    }
    await reg.save();
    setImmediate(() => notify(reg, event, 'approved'));
    res.json({ registration: reg, player });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/admin/registration/:id/reject', auth, async (req, res) => {
  try {
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    if (reg.status === 'Approved') return res.status(400).json({ error: 'Approved players are managed on the Players page' });
    reg.status = 'Rejected';
    await reg.save();
    res.json(reg);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/admin/registration/:id', auth, async (req, res) => {
  try {
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    if (reg.status === 'Approved') return res.status(400).json({ error: 'Approved players are managed on the Players page' });
    await reg.deleteOne();
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// send or resend an email by hand ("registered" or "approved" text). Any "channel" in the body is ignored.
router.post('/admin/registration/:id/notify', auth, async (req, res) => {
  try {
    if (!email.status().configured) return res.status(422).json({ error: 'Email is not configured on the server' });
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    if (!reg.email) return res.status(422).json({ error: 'This player has no email address' });
    const [event, link] = await Promise.all([AuctionEvent.findById(reg.auctionEvent), RegistrationLink.findOne({ auctionEvent: reg.auctionEvent })]);
    if (!event || !link) return res.status(404).json({ error: 'Auction not found' });
    const entry = await sendOne(reg, link, event, req.body?.kind === 'approved' ? 'approved' : 'registered');
    if (entry.status === 'failed') return res.status(422).json({ error: entry.error });
    res.json(entry);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/admin/registration/:id/fetch-stats', auth, async (req, res) => {
  try {
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    const r = await lookupStats(reg.mobile);
    if (!r.ok) return res.status(422).json({ error: r.reason });
    reg.stats = r.stats;
    reg.statsSource = 'cricheroes';
    await reg.save();
    res.json({ stats: r.stats });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;