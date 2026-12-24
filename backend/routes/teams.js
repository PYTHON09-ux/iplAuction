const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const Player = require('../models/Player');
const auth = require('../middleware/auth');
const { linkRetained } = require('../utils/retained');
const { teamUpload, stripServerOwned, applyTeamImages, destroyImages, uploadedIds, teamImageIds } = require('../utils/teamImages');

// GET all teams (public)
router.get('/', async (req, res) => {
  try {
    const { auctionEvent } = req.query;
    const filter = auctionEvent ? { auctionEvent } : {};
    const teams = await Team.find(filter).populate('players', 'name role soldPrice status imageUrl');
    res.json(teams);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET single team (public)
router.get('/:id', async (req, res) => {
  try {
    const team = await Team.findById(req.params.id).populate('players');
    if (!team) return res.status(404).json({ error: 'Team not found' });
    res.json(team);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create team with optional logo, owner photo and icon player photo (admin only)
router.post('/', auth, teamUpload, async (req, res) => {
  try {
    const body = stripServerOwned({ ...req.body });
    ['ownerPlayer', 'iconPlayer'].forEach(k => { if (body[k] === '') body[k] = null; });
    const team = new Team(body);
    applyTeamImages(req, team);
    const commit = await linkRetained(team);
    await team.save();
    await commit();
    res.status(201).json(team);
  } catch (err) {
    await destroyImages(uploadedIds(req));          // do not leave uploaded images behind when the team was not saved
    res.status(400).json({ error: err.message });
  }
});

// PUT update team (admin only)
router.put('/:id', auth, teamUpload, async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) { await destroyImages(uploadedIds(req)); return res.status(404).json({ error: 'Team not found' }); }
    const data = stripServerOwned({ ...req.body });
    ['_id', '__v', 'createdAt', 'updatedAt', 'players', 'auctionEvent', 'remainingBudget'].forEach(k => delete data[k]);
    team.set(data);
    const replaced = applyTeamImages(req, team);
    await team.save();
    await destroyImages(replaced);                  // old images are removed only after the new state is saved
    res.json(team);
  } catch (err) {
    await destroyImages(uploadedIds(req));
    res.status(400).json({ error: err.message });
  }
});

// DELETE team (admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ error: 'Team not found' });
    await destroyImages(teamImageIds(team));
    await Player.updateMany({ team: team._id, status: 'Retained' }, { inAuction: true });
    await Player.updateMany({ team: team._id }, { team: null, status: 'Available', soldPrice: null });
    await team.deleteOne();
    res.json({ message: 'Team deleted and players reset' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;