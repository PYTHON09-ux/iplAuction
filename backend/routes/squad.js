// Trades and unsold pick-ups. Both open only after every player has been auctioned.
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Team = require('../models/Team');
const Player = require('../models/Player');
const auth = require('../middleware/auth');
const AuctionEvent = require('../models/AuctionEvent');
const calc = require('../utils/auctionBidCalculator');

const fail = (msg) => { throw new Error(msg); };

async function assertAuctionDone(auctionEvent, session) {
  const left = await Player.countDocuments({ auctionEvent, status: 'Available', inAuction: { $ne: false } }).session(session);
  if (left) fail(`${left} players are still to be auctioned`);
}

// same category caps as the auction; only the roles coming in are checked
async function assertCaps(team, incoming, session) {
  const event = await AuctionEvent.findById(team.auctionEvent).select('categoryCapEnabled categoryCaps').session(session).lean();
  const caps = calc.getCaps(event);
  if (!caps) return;
  const rows = await Player.find({ _id: { $in: team.players } }).select('role').session(session).lean();
  const counts = calc.countRoles(rows);
  for (const { _id, role } of rows) {
    if (incoming.some(id => String(id) === String(_id)) && caps[role] !== undefined && counts[role] > caps[role]) {
      fail(`${team.name} would have too many ${role} players`);
    }
  }
}

// transactions need a replica set (MongoDB Atlas has one)
const inTransaction = (work) => async (req, res) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(() => work(req.body, session));
    res.json({ ok: true });
  } catch (err) { res.status(400).json({ error: err.message }); }
  finally { session.endSession(); }
};

// cash > 0 means team A pays team B; a negative value means B pays A
router.post('/trade', auth, inTransaction(async ({ teamA, teamB, playersA = [], playersB = [], cash = 0 }, session) => {
  if (teamA === teamB) fail('Choose two different teams');
  const a = await Team.findById(teamA).session(session);
  const b = await Team.findById(teamB).session(session);
  if (!a || !b) fail('Team not found');
  if (String(a.auctionEvent) !== String(b.auctionEvent)) fail('Teams are in different auctions');
  if (!playersA.length && !playersB.length) fail('Choose at least one player');
  await assertAuctionDone(a.auctionEvent, session);

  const money = Number(cash);
  if (!Number.isFinite(money)) fail('Cash must be a number');

  for (const [team, ids] of [[a, playersA], [b, playersB]]) {
    const n = await Player.countDocuments({ _id: { $in: ids }, team: team._id, status: 'Sold' }).session(session);
    if (n !== ids.length) fail(`${team.name}: only auctioned players in the squad can be traded`);
  }

  for (const [team, out, inc, paid] of [[a, playersA, playersB, money], [b, playersB, playersA, -money]]) {
    const before = team.players.length;
    team.players.pull(...out);
    team.players.push(...inc);
    const after = team.players.length;
    if (after > team.maxPlayers) fail(`${team.name} would have more than ${team.maxPlayers} players`);
    if (after < Math.min(before, team.minPlayers)) fail(`${team.name} would drop below ${team.minPlayers} players`);
    if (team.remainingBudget - paid < 0) fail(`${team.name} does not have enough purse`);
    team.remainingBudget -= paid;
    team.budget -= paid;          // cash moves the purse, not the "spent" figure
    await assertCaps(team, inc, session);
  }

  await a.save({ session });
  await b.save({ session });
  await Player.updateMany({ _id: { $in: playersA } }, { team: b._id }, { session });
  await Player.updateMany({ _id: { $in: playersB } }, { team: a._id }, { session });
}));

// sign an unsold player at base price; releaseId makes room when the squad is full
router.post('/acquire', auth, inTransaction(async ({ teamId, playerId, releaseId }, session) => {
  const team = await Team.findById(teamId).session(session);
  const player = await Player.findById(playerId).session(session);
  if (!team || !player) fail('Team or player not found');
  if (player.status !== 'Unsold' || String(player.auctionEvent) !== String(team.auctionEvent)) fail('This player is not available');
  await assertAuctionDone(team.auctionEvent, session);

  if (releaseId) {
    const out = await Player.findOne({ _id: releaseId, team: team._id, status: 'Sold' }).session(session);
    if (!out) fail('That player cannot be released');
    team.players.pull(out._id);
    out.set({ status: 'Unsold', team: null, soldPrice: null });   // no refund
    await out.save({ session });
  }
  if (team.players.length >= team.maxPlayers) fail('Squad is full. Choose a player to release');
  if (team.remainingBudget < player.basePrice) fail('Not enough purse');

  team.players.push(player._id);
  team.remainingBudget -= player.basePrice;
  await assertCaps(team, [player._id], session);
  player.set({ status: 'Sold', team: team._id, soldPrice: player.basePrice });
  await team.save({ session });
  await player.save({ session });
}));

module.exports = router;