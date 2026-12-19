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
const { cloudinary } = require('../middleware/cloudinary');
const { fuzzyFind } = require('../utils/fuzzy');
const { mergeFields, publicFields, ROLES: ROLE_LIST, BATTING: BATTING_LIST, DEFAULT_FIELDS } = require('../utils/regForm');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROLES = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];
const BATTING = ['Right-Hand', 'Left-Hand'];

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

/* ───────────── emails (Brevo / SMTP) ───────────── */

const DEFAULT_REGISTER = 'Hi {name},\n\nYour player registration for {event} is received. The organisers will confirm it shortly.\n\nThank you!';
const DEFAULT_APPROVE = 'Hi {name},\n\nYou are now in the {event} player list. All the best!';
const SUBJECTS = {
  registered: 'Registration received - {event}',
  approved: 'You are in the {event} player list',
};

function contentFor(link, kind, vars) {
  const tpl = kind === 'approved'
    ? (link.approveTemplate || DEFAULT_APPROVE)
    : (link.registerTemplate || DEFAULT_REGISTER);
  return { subject: email.render(SUBJECTS[kind], vars), text: email.render(tpl, vars) };
}

// sends one email and writes the result on the registration, so the admin can see it
async function sendOne(reg, link, event, kind) {
  const entry = { channel: 'email', kind, status: 'sent', at: new Date() };
  try {
    const { subject, text } = contentFor(link, kind, { name: reg.name, event: event.name });
    const r = await email.sendEmail(reg.email, subject, text);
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
    else if (kind === 'approved' && link.emailOnApprove) await sendOne(reg, link, event, 'approved');
  } catch (e) { console.error('Registration email error:', e.message); }
}

/* ───────────── public (the link players open) ───────────── */

/* reads the submitted form against the form the admin built; returns { error } or the clean values */
function readSubmission(fields, body, file) {
  const values = {};
  const answers = [];
  let custom = {};
  try { custom = JSON.parse(body.answers || '{}') || {}; } catch (e) { custom = {}; }

  for (const f of fields.filter(x => x.enabled)) {
    if (f.type === 'photo') {
      if (f.required && !file) return { error: `Please add your ${f.label.toLowerCase()}` };
      continue;
    }
    const raw = String((f.builtin ? body[f.key] : custom[f.key]) ?? '').trim();
    if (!raw) {
      if (f.required) return { error: `${f.label} is required` };
      continue;
    }
    let v = raw;
    if (f.key === 'mobile') {
      v = raw.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(v)) return { error: 'Enter a valid 10 digit mobile number' };
    } else if (f.type === 'number') {
      if (!Number.isFinite(Number(raw))) return { error: `${f.label} must be a number` };
      v = Number(raw);
      if (f.key === 'age') v = Math.min(70, Math.max(8, v));
      if (f.key === 'jerseyNumber') v = Math.min(999, Math.max(0, Math.round(v)));
    } else if (f.type === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw)) return { error: `Enter a valid ${f.label.toLowerCase()}` };
      v = raw.slice(0, 120);
    } else if (f.type === 'select') {
      if (!(f.options || []).includes(raw)) return { error: `Choose a valid ${f.label.toLowerCase()}` };
    } else if (f.type === 'date') {
      if (Number.isNaN(Date.parse(raw))) return { error: `${f.label} is not a valid date` };
      v = raw.slice(0, 10);
    } else {
      v = raw.slice(0, f.type === 'textarea' ? 800 : 200);
    }
    if (f.builtin) values[f.key] = v;
    else answers.push({ key: f.key, label: f.label, value: String(v) });
  }
  return { values, answers };
}

router.get('/public/:token', async (req, res) => {
  try {
    const link = await RegistrationLink.findOne({ token: String(req.params.token).toUpperCase() });
    if (!link) return res.status(404).json({ error: 'This registration link is not valid' });
    const event = await AuctionEvent.findById(link.auctionEvent).select('name logo season description defaultBasePrice');
    if (!event) return res.status(404).json({ error: 'Auction not found' });
    res.json({
      enabled: link.enabled,
      updateEnabled: link.updateEnabled,
      event: { name: event.name, logo: event.logo, season: event.season, description: event.description },
      fields: publicFields(mergeFields(link.formFields)),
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

    const fields = mergeFields(link.formFields);
    const file = photoFile(req);
    const { error, values, answers } = readSubmission(fields, req.body, file);
    if (error) return res.status(400).json({ error });

    const dup = await PlayerRegistration.findOne({ auctionEvent: event._id, mobile: values.mobile, status: { $ne: 'Rejected' } });
    if (dup) return res.status(409).json({ error: 'This mobile number is already registered' });

    const mother = fields.find(f => f.key === 'motherName');
    const reg = new PlayerRegistration({
      auctionEvent: event._id,
      name: values.name,
      mobile: values.mobile,
      role: values.role,
      motherName: values.motherName || '',
      email: values.email || '',
      battingStyle: BATTING_LIST.includes(values.battingStyle) ? values.battingStyle : 'Right-Hand',
      bowlingStyle: values.bowlingStyle || 'Right-Arm',
      nationality: values.nationality || 'Indian',
      age: values.age ?? 22,
      jerseyNumber: values.jerseyNumber ?? null,
      answers,
      imageUrl: file ? file.path : '',
      imagePublicId: file ? (file.filename || file.public_id || '') : '',
    });
    reg.$locals.motherOptional = !mother || !mother.enabled || !mother.required;   // otherwise the model insists on it
    await reg.save();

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

/* ───────────── existing players complete their details ───────────── */

// identity and private fields can never be changed from the public page
const UPDATABLE_BUILTIN = ['age', 'jerseyNumber', 'battingStyle', 'bowlingStyle', 'nationality'];
const updLimit = rateLimit(60, 10 * 60 * 1000);

const updatableFields = (link) => mergeFields(link.formFields).filter(f =>
  f.enabled && (link.updateFields || []).includes(f.key) && (f.type === 'photo' || !f.builtin || UPDATABLE_BUILTIN.includes(f.key)));

function currentValues(player, fields) {
  const v = {};
  for (const f of fields) {
    if (f.type === 'photo') continue;
    const val = f.builtin ? player[f.key] : (player.answers || []).find(a => a.key === f.key)?.value;
    if (val === undefined || val === null || val === '') continue;
    if (f.type === 'select' && !(f.options || []).includes(String(val))) continue;   // stale value: show as empty
    v[f.key] = String(val);
  }
  return v;
}
const lockedKeys = (player, fields, link) => {
  if (!link.updateLockFilled) return [];
  const v = currentValues(player, fields);
  return fields.filter(f => (f.type === 'photo' ? !!player.imageUrl : v[f.key] !== undefined)).map(f => f.key);
};

async function loadUpdate(req, res, withPlayer = true) {
  const link = await RegistrationLink.findOne({ token: String(req.params.token).toUpperCase() });
  if (!link) { res.status(404).json({ error: 'This link is not valid' }); return null; }
  if (!link.updateEnabled) { res.status(403).json({ error: 'Updating details is switched off right now' }); return null; }
  const event = await AuctionEvent.findById(link.auctionEvent);
  if (!event) { res.status(404).json({ error: 'Auction not found' }); return null; }
  const fields = updatableFields(link);
  if (!withPlayer) return { link, event, fields };
  const player = await Player.findOne({ _id: req.params.id, auctionEvent: event._id });
  if (!player) { res.status(404).json({ error: 'Player not found' }); return null; }
  return { link, event, fields, player };
}

// nothing is listed: a name must be typed, only close matches come back, no private data
router.get('/public/:token/find', updLimit, async (req, res) => {
  try {
    const ctx = await loadUpdate(req, res, false);
    if (!ctx) return;
    const players = await Player.find({ auctionEvent: ctx.event._id }).select('name role').lean();
    res.json(fuzzyFind(req.query.q, players, p => p.name).map(p => ({ _id: p._id, name: p.name, role: p.role })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// the fields this player may fill, with what is already there
router.get('/public/:token/player/:id', updLimit, async (req, res) => {
  try {
    const ctx = await loadUpdate(req, res);
    if (!ctx) return;
    const { link, fields, player } = ctx;
    res.json({
      player: { name: player.name, imageUrl: player.imageUrl || '' },
      fields: publicFields(fields),
      values: currentValues(player, fields),
      locked: lockedKeys(player, fields, link),
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/public/:token/player/:id', updLimit, uploadPhoto, async (req, res) => {
  const file = photoFile(req);
  const drop = () => (file?.filename ? cloudinary.uploader.destroy(file.filename).catch(() => { }) : null);
  try {
    const ctx = await loadUpdate(req, res);
    if (!ctx) return drop();
    const { link, fields, player } = ctx;
    const locked = new Set(lockedKeys(player, fields, link));
    const photoF = fields.find(f => f.type === 'photo');
    const photoOpen = photoF && !locked.has(photoF.key);
    const editable = fields.filter(f => !locked.has(f.key)).map(f => ({ ...f, required: false }));   // partial fill is fine

    const { error, values, answers } = readSubmission(editable, req.body, photoOpen ? file : null);
    if (error) return drop(), res.status(400).json({ error });

    if (values.jerseyNumber !== undefined) {
      const clash = await Player.exists({ auctionEvent: ctx.event._id, jerseyNumber: values.jerseyNumber, _id: { $ne: player._id } });
      if (clash) return drop(), res.status(400).json({ error: `Jersey number ${values.jerseyNumber} is already taken. Please choose another` });
    }
    UPDATABLE_BUILTIN.forEach(k => { if (values[k] !== undefined) player[k] = values[k]; });
    for (const a of answers) {
      const i = player.answers.findIndex(x => x.key === a.key);
      if (i >= 0) player.answers[i] = a; else player.answers.push(a);
    }
    if (file && photoOpen) {
      if (player.imagePublicId) await cloudinary.uploader.destroy(player.imagePublicId).catch(() => { });
      player.imageUrl = file.path;
      player.imagePublicId = file.filename || file.public_id || '';
    } else if (file) drop();
    await player.save();
    res.json({ ok: true, imageUrl: player.imageUrl || '' });
  } catch (err) { drop(); res.status(400).json({ error: err.message }); }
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
    emailOnRegister: link.emailOnRegister, emailOnApprove: link.emailOnApprove,
    registerTemplate: link.registerTemplate || '', approveTemplate: link.approveTemplate || '',
    defaults: { register: DEFAULT_REGISTER, approve: DEFAULT_APPROVE },
    email: email.status(),
    updateEnabled: link.updateEnabled, updateFields: link.updateFields || [], updateLockFilled: link.updateLockFilled,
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

    if (typeof req.body.updateEnabled === 'boolean') link.updateEnabled = req.body.updateEnabled;
    if (typeof req.body.updateLockFilled === 'boolean') link.updateLockFilled = req.body.updateLockFilled;
    if (Array.isArray(req.body.updateFields)) {
      const ok = new Set(mergeFields(link.formFields).filter(f => f.type === 'photo' || !f.builtin || UPDATABLE_BUILTIN.includes(f.key)).map(f => f.key));
      link.updateFields = req.body.updateFields.filter(k => ok.has(k));
    }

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

/* the form the admin builds */
router.get('/admin/:eventId/form', auth, async (req, res) => {
  try {
    const link = await ensureLink(req.params.eventId);
    res.json({ fields: mergeFields(link.formFields) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/admin/:eventId/form', auth, async (req, res) => {
  try {
    if (!Array.isArray(req.body.fields)) return res.status(400).json({ error: 'No fields sent' });
    const fields = mergeFields(req.body.fields);
    if (fields.filter(f => !f.builtin).length > 30) return res.status(400).json({ error: 'A form can have at most 30 extra fields' });
    const link = await ensureLink(req.params.eventId);
    link.formFields = fields;
    link.markModified('formFields');
    await link.save();
    res.json({ fields });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/admin/:eventId/form/reset', auth, async (req, res) => {
  try {
    const link = await ensureLink(req.params.eventId);
    link.formFields = undefined;
    await link.save();
    res.json({ fields: mergeFields(undefined) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* everything known about the players of an auction, for the PDF report */
router.get('/admin/:eventId/export', auth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const [event, link, players, regs] = await Promise.all([
      AuctionEvent.findById(eventId).select('name season logo description'),
      RegistrationLink.findOne({ auctionEvent: eventId }),
      Player.find({ auctionEvent: eventId }).populate('team', 'name shortName').sort('auctionOrder name'),
      PlayerRegistration.find({ auctionEvent: eventId }),
    ]);
    if (!event) return res.status(404).json({ error: 'Auction not found' });

    const fields = mergeFields(link?.formFields);
    const label = (k, d) => fields.find(f => f.key === k)?.label || d;
    const regJson = (r) => ({
      mobile: r.mobile, email: r.email || '', motherName: r.motherName || '',
      answers: (r.answers || []).map(a => ({ label: a.label, value: a.value })),
      status: r.status, registeredAt: r.createdAt,
    });
    const byPlayer = new Map(regs.filter(r => r.player).map(r => [String(r.player), r]));

    const rows = players.map(p => ({
      _id: p._id,
      answers: (p.answers || []).map(a => ({ key: a.key, label: a.label, value: a.value })),
      name: p.name, role: p.role, status: p.status, basePrice: p.basePrice, soldPrice: p.soldPrice,
      team: p.team ? p.team.name : '', imageUrl: p.imageUrl, age: p.age, jerseyNumber: p.jerseyNumber,
      battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, nationality: p.nationality,
      stats: p.stats || {},
      registration: byPlayer.has(String(p._id)) ? regJson(byPlayer.get(String(p._id))) : null,
    }));

    const pending = req.query.pending === '1'
      ? regs.filter(r => r.status === 'Pending').map(r => ({
        name: r.name, role: r.role, status: 'Pending approval', basePrice: null, soldPrice: null, team: '',
        imageUrl: r.imageUrl, age: r.age, jerseyNumber: r.jerseyNumber, battingStyle: r.battingStyle,
        bowlingStyle: r.bowlingStyle, nationality: r.nationality, stats: r.stats || {}, registration: regJson(r),
      }))
      : [];

    res.json({
      event: { name: event.name, season: event.season, logo: event.logo, description: event.description },
      generatedAt: new Date(),
      labels: { motherName: label('motherName', "Mother's name"), mobile: label('mobile', 'Mobile number'), email: label('email', 'Email') },
      players: [...rows, ...pending],
    });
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

// send or resend an email by hand ("registered" or "approved" text)
router.post('/admin/registration/:id/notify', auth, async (req, res) => {
  try {
    if (!email.status().configured) return res.status(422).json({ error: 'Email is not configured on the server' });
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    if (!reg.email) return res.status(422).json({ error: 'This player did not give an email address' });
    const [event, link] = await Promise.all([
      AuctionEvent.findById(reg.auctionEvent),
      RegistrationLink.findOne({ auctionEvent: reg.auctionEvent }),
    ]);
    if (!event || !link) return res.status(404).json({ error: 'Auction not found' });
    const entry = await sendOne(reg, link, event, req.body.kind === 'approved' ? 'approved' : 'registered');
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