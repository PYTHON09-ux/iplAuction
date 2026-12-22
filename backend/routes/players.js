const express = require('express');
const router = express.Router();
const Player = require('../models/Player');
const PlayerRegistration = require('../models/PlayerRegistration');
const auth = require('../middleware/auth');
const { uploadPlayer, cloudinary } = require('../middleware/cloudinary');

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
    res.json(updated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE player (admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: 'Player not found' });

    // delete the registration this player came from, if there is one
    // const registration = await PlayerRegistration.findOne({ player: player._id });
    // if (registration) await registration.deleteOne();

    // delete the photo from Cloudinary
    if (player.imagePublicId) {
      await cloudinary.uploader.destroy(player.imagePublicId).catch(() => {});
    }

    // remove the player from the auction
    await require('../models/AuctionEvent').updateOne(
      { _id: player.auctionEvent },
      { $pull: { players: player._id } }
    );

    await player.deleteOne();
    res.json({
      message: 'Player and associated registration deleted successfully',
      registrationDeleted: !!registration,
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT reset player to available (admin only)
router.put('/:id/reset', auth, async (req, res) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) return res.status(404).json({ error: 'Player not found' });
    player.status = 'Available'; player.soldPrice = null; player.team = null;
    await player.save();
    res.json(player);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;