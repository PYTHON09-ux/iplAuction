const express = require('express');
const router = express.Router();
const Player = require('../models/Player');
const PlayerRegistration = require('../models/PlayerRegistration');
const auth = require('../middleware/auth');
const { uploadPlayer, cloudinary } = require('../middleware/cloudinary');
const Team = require('../models/Team');

// the admin form sends objects and lists as JSON text; turn them back into real values
function readJsonFields(body) {
  const data = { ...body };
  ['stats', 'answers'].forEach((k) => {
    if (typeof data[k] === 'string') {
      try { data[k] = JSON.parse(data[k]); } catch (e) { delete data[k]; }
    }
  });
  // an empty jersey box means "no number", not 0
  if (data.jerseyNumber === '') data.jerseyNumber = null;
  return data;
}

// GET all players (public)
router.get('/', async (req, res) => {
  try {
    const { status, role, team, auctionEvent } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (role) filter.role = role;
    if (team) filter.team = team;
    if (auctionEvent) filter.auctionEvent = auctionEvent;
    const players = await Player.find(filter).populate('team', 'name shortName color logo').sort('auctionOrder name');
    res.json(players);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET single player (public)
router.get('/:id', async (req, res) => {
  try {
    const player = await Player.findById(req.params.id).populate('team');
    if (!player) return res.status(404).json({ error: 'Player not found' });
    res.json(player);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create player with optional image (admin only)
router.post('/', auth, uploadPlayer.single('image'), async (req, res) => {
  try {
    const data = readJsonFields(req.body);
    if (req.file) { data.imageUrl = req.file.path; data.imagePublicId = req.file.filename; }
    const player = new Player(data);
    await player.save();
    res.status(201).json(player);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT update player (admin only)
router.put('/:id', auth, uploadPlayer.single('image'), async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: 'Player not found' });
    const data = readJsonFields(req.body);
    if (req.file) {
      if (player.imagePublicId) await cloudinary.uploader.destroy(player.imagePublicId).catch(() => {});
      data.imageUrl = req.file.path;
      data.imagePublicId = req.file.filename;
    }
    const updated = await Player.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).populate('team', 'name shortName color');
    await Team.updateMany({ ownerPlayer: updated._id, ownerImagePublicId: { $in: ['', null] } }, { ownerImage: updated.imageUrl, owner: updated.name });
await Team.updateMany({ iconPlayer: updated._id }, { iconPlayerImage: updated.imageUrl, iconPlayerName: updated.name });
    res.json(updated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE player (admin only)
// DELETE player (admin only): keeps a full copy in the registration collection
router.delete('/:id', auth, async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: 'Player not found' });
    if (player.status === 'Retained') return res.status(400).json({ error: 'Remove this player as owner or icon in the team first' });
    const p = player.toObject();

    // use their registration if they have one, otherwise make one
    const reg = (await PlayerRegistration.findOne({ player: p._id }))
      || new PlayerRegistration({ auctionEvent: p.auctionEvent });

    // merge extra fields, the player's newer answers win
    const answers = new Map((reg.toObject().answers || []).map(a => [a.key, a]));
    (p.answers || []).forEach(a => answers.set(a.key, { key: a.key, label: a.label, value: a.value }));

    const keys = ['name', 'role', 'mobile', 'email', 'battingStyle', 'bowlingStyle',
      'nationality', 'age', 'jerseyNumber', 'stats', 'imageUrl', 'imagePublicId'];
    keys.forEach(k => {
      if (p[k] !== undefined && p[k] !== null && p[k] !== '') reg.set(k, p[k]);
    });
    reg.set({ answers: [...answers.values()], status: 'Pending', player: null });

    // inserted players may have no mobile number, so skip validation
    await reg.save({ validateBeforeSave: false });

    await require('../models/AuctionEvent').updateOne(
      { _id: p.auctionEvent },
      { $pull: { players: p._id } }
    );
    await player.deleteOne();

    // the photo is NOT deleted from Cloudinary, the registration still uses it
    res.json({ message: 'Player deleted successfully', registrationPreserved: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT reset player to available (admin only)
router.put('/:id/reset', auth, async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: 'Player not found' });
    if (player.status === 'Retained') return res.status(400).json({ error: 'Remove this player as owner or icon in the team first' });
    player.status = 'Available'; player.soldPrice = null; player.team = null;
    await player.save();
    res.json(player);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;