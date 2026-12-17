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
const twilio = require('../services/twilio');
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

/* ───────────── messages through Twilio ───────────── */

const DEFAULT_SMS = 'Hi {name}, your player registration for {event} is received. The organisers will confirm it shortly. Thank you!';
const DEFAULT_CALL = 'Hello {name}. This is a message from {event}. Your player registration is complete. The organisers will confirm it shortly. Thank you.';
const DEFAULT_APPROVE = 'Hi {name}, you are now in the {event} player list. All the best!';

function textFor(link, channel, kind, vars) {
  if (kind === 'approved') return twilio.render(link.approveTemplate || DEFAULT_APPROVE, vars);
  if (channel === 'call') return twilio.render(link.callTemplate || DEFAULT_CALL, vars);
  return twilio.render(link.smsTemplate || DEFAULT_SMS, vars);
}

// sends one message and writes the result on the registration, so the admin can see it
async function sendOne(reg, link, event, channel, kind) {
  const entry = { channel, kind, status: 'sent', at: new Date() };
  try {
    const text = textFor(link, channel, kind, { name: reg.name, event: event.name });
    const r = channel === 'call' ? await twilio.makeCall(reg.mobile, text) : await twilio.sendSms(reg.mobile, text);
    entry.sid = r.sid;
  } catch (e) {
    entry.status = 'failed';
    entry.error = String(e.message || 'Failed').slice(0, 200);
  }
  await PlayerRegistration.updateOne({ _id: reg._id }, { $push: { notifications: entry } });
  return entry;
}

// the automatic messages; never blocks or breaks the registration itself
async function notify(reg, event, kind) {
  try {
    if (!twilio.status().configured) return;
    const link = await RegistrationLink.findOne({ auctionEvent: reg.auctionEvent });
    if (!link) return;
    if (kind === 'registered') {
      if (link.smsOnRegister) await sendOne(reg, link, event, 'sms', 'registered');
      if (link.callOnRegister) await sendOne(reg, link, event, 'call', 'registered');
    } else if (kind === 'approved' && link.smsOnApprove) {
      await sendOne(reg, link, event, 'sms', 'approved');
    }
  } catch (e) { console.error('Registration message error:', e.message); }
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
    smsOnRegister: link.smsOnRegister, callOnRegister: link.callOnRegister, smsOnApprove: link.smsOnApprove,
    smsTemplate: link.smsTemplate || '', callTemplate: link.callTemplate || '', approveTemplate: link.approveTemplate || '',
    defaults: { sms: DEFAULT_SMS, call: DEFAULT_CALL, approve: DEFAULT_APPROVE },
    twilio: twilio.status(),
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
    ['smsOnRegister', 'callOnRegister', 'smsOnApprove'].forEach(k => { if (typeof req.body[k] === 'boolean') link[k] = req.body[k]; });
    ['smsTemplate', 'callTemplate', 'approveTemplate'].forEach(k => { if (typeof req.body[k] === 'string') link[k] = req.body[k].trim().slice(0, 400); });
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

// send or resend a message by hand (SMS or call, "registered" or "approved" text)
router.post('/admin/registration/:id/notify', auth, async (req, res) => {
  try {
    const { channel, kind } = req.body;
    if (!['sms', 'call'].includes(channel)) return res.status(400).json({ error: 'Choose sms or call' });
    if (!twilio.status().configured) return res.status(422).json({ error: 'Twilio is not configured on the server' });
    const reg = await PlayerRegistration.findById(req.params.id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });
    const [event, link] = await Promise.all([AuctionEvent.findById(reg.auctionEvent), RegistrationLink.findOne({ auctionEvent: reg.auctionEvent })]);
    if (!event || !link) return res.status(404).json({ error: 'Auction not found' });
    const entry = await sendOne(reg, link, event, channel, kind === 'approved' ? 'approved' : 'registered');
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