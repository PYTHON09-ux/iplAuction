const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const Team = require('../models/Team'), Player = require('../models/Player'), Event = require('../models/AuctionEvent'), Sess = require('../models/AuctionSession');

const app = express(); app.use(express.json());
app.use('/api/auction', require('../routes/auction')); app.use('/api/events', require('../routes/events'));
const ADMIN = jwt.sign({ id: '0123456789abcdef01234567' }, process.env.JWT_SECRET || 'dev_secret_change_me', { expiresIn: '1h' });
const auth = { Authorization: `Bearer ${ADMIN}` };
const post = (p, b) => request(app).post('/api/auction' + p).set(auth).send(b);

let ev, A, B, players, session;
// spec = [[role, price], ...]; the first player goes on the block
async function seed(spec, { caps = {}, enabled = true, budget = 1000, min = 2, max = 4 } = {}) {
  await Promise.all([Team, Player, Event, Sess, mongoose.model('AuctionRequestLog')].map(m => m.deleteMany({})));
  ev = await Event.create({ name: 'E', minBidIncrement: 10, categoryCapEnabled: enabled, categoryCaps: caps });
  [A, B] = await Team.create(['A', 'B'].map(n => ({ name: n, shortName: n, owner: 'o', auctionEvent: ev._id, budget, remainingBudget: budget, minPlayers: min, maxPlayers: max })));
  players = await Player.create(spec.map(([role, basePrice], i) => ({ name: 'P' + i, role, basePrice, auctionEvent: ev._id })));
  session = (await post('/start', { playerId: players[0]._id, auctionEvent: ev._id })).body;
}
async function give(team, i) {
  await Team.updateOne({ _id: team._id }, { $push: { players: players[i]._id } });
  await Player.updateOne({ _id: players[i]._id }, { status: 'Sold', team: team._id });
}
const bid = (team, amount) => post('/bid', { sessionId: session._id, teamId: team._id, amount });

test.before(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27018/auctioncaptest?replicaSet=rs0&directConnection=true'); // own database
  for (const m of mongoose.modelNames()) await mongoose.model(m).createCollection().catch(() => {});
  await mongoose.model('AuctionRequestLog').init();
});
test.after(() => mongoose.disconnect());

const bowlers = [['Bowler', 100], ['Bowler', 100], ['Bowler', 100], ['Batsman', 400]];

test('team with a full category is rejected, another team can bid', async () => {
  await seed(bowlers, { caps: { bowler: 1 } });
  await give(A, 1);
  assert.equal((await bid(A, 100)).body.code, 'CATEGORY_FULL');
  assert.equal((await bid(B, 100)).status, 200);
});

test('capping switched off: the same team can bid', async () => {
  await seed(bowlers, { caps: { bowler: 1 }, enabled: false });
  await give(A, 1);
  assert.equal((await bid(A, 100)).status, 200);
});

test('full squad is reported as SQUAD_FULL', async () => {
  await seed(bowlers, { caps: { bowler: 1 }, max: 1, min: 1 });
  await give(A, 1);
  assert.equal((await bid(A, 100)).body.code, 'SQUAD_FULL');
});

test('Wicket-Keeper is not limited', async () => {
  await seed([['Wicket-Keeper', 100], ['Batsman', 100]], { caps: { batsman: 0, bowler: 0, allRounder: 0 } });
  assert.equal((await bid(A, 100)).status, 200);
});

const mixed = [['Bowler', 100], ['Batsman', 50], ['Batsman', 50], ['Bowler', 300], ['All-Rounder', 500]];

test('reserve skips a full category, and bid-power agrees with /bid', async () => {
  await seed(mixed, { caps: { batsman: 1 }, min: 3, max: 5 });
  await give(A, 1);
  const r = await request(app).get(`/api/auction/bid-power?sessionId=${session._id}`).set(auth);
  const a = r.body.teams.find(t => t.teamId === String(A._id));
  assert.equal(a.maxBid, 700); assert.equal(a.reserve, 300); assert.equal(a.blocked, null);
  assert.equal(a.counts.Batsman, 1); assert.equal(a.caps.Batsman, 1); assert.equal(a.playerRole, 'Bowler');
  assert.equal((await bid(A, 710)).body.code, 'EXCEEDS_MAX_BID');
  assert.equal((await bid(A, 700)).status, 200);
});

test('sold refuses if the limit was lowered after the bid, and changes nothing', async () => {
  await seed(bowlers, { caps: { bowler: 2 } });
  await give(A, 1);
  assert.equal((await bid(A, 100)).status, 200);
  await Event.updateOne({ _id: ev._id }, { 'categoryCaps.bowler': 1 });
  const r = await post('/sold', { sessionId: session._id });
  assert.equal(r.body.code, 'CATEGORY_FULL');
  assert.equal((await Team.findById(A._id)).remainingBudget, 1000);
  assert.equal((await Player.findById(players[0]._id)).status, 'Available');
  assert.equal((await Sess.findById(session._id)).status, 'Active');
});

test('sold reserve check ignores players in a full category', async () => {
  await seed(mixed, { caps: { batsman: 1 }, min: 3, max: 5 });
  await give(A, 1);
  await bid(A, 700);
  await Team.updateOne({ _id: A._id }, { remainingBudget: 900 });   // leaves 200, needs 300
  assert.equal((await post('/sold', { sessionId: session._id })).body.code, 'SQUAD_NOT_COMPLETABLE');
  assert.equal((await Team.findById(A._id)).players.length, 1);
});

test('bid-batch keeps valid bids and stops at the full category', async () => {
  await seed(bowlers, { caps: { bowler: 1 } });
  await give(A, 1);
  const r = await post('/bid-batch', { sessionId: session._id, ops: [{ type: 'bid', teamId: B._id, amount: 100 }, { type: 'bid', teamId: A._id, amount: 110 }] });
  assert.equal(r.status, 409); assert.equal(r.body.code, 'CATEGORY_FULL'); assert.equal(r.body.applied, 1);
  assert.equal((await Sess.findById(session._id)).bids.length, 1);
});

test('buying fills the category and reset-player frees it again', async () => {
  await seed(bowlers, { caps: { bowler: 1 } });
  await bid(A, 100);
  assert.equal((await post('/sold', { sessionId: session._id })).status, 200);
  session = (await post('/start', { playerId: players[1]._id, auctionEvent: ev._id })).body;
  assert.equal((await bid(A, 100)).body.code, 'CATEGORY_FULL');
  await post('/reset-player', { playerId: players[0]._id });
  assert.equal((await bid(A, 100)).status, 200);
});

test('organiser settings are saved, blank means no limit, and can be switched off', async () => {
  const made = await request(app).post('/api/events').set(auth)
    .field('name', 'Caps').field('categoryCapEnabled', 'true')
    .field('categoryCaps', JSON.stringify({ batsman: 4, bowler: 0, allRounder: '' }));
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.equal(made.body.categoryCapEnabled, true);
  assert.deepEqual(made.body.categoryCaps, { batsman: 4, bowler: 0, allRounder: null });
  const off = await request(app).put(`/api/events/${made.body._id}`).set(auth).field('categoryCapEnabled', 'false');
  assert.equal(off.body.categoryCapEnabled, false);
});

// Waiting for the changes to routes/teamPortal.js
test.todo('team portal /me returns categories with role, have and max');
test.todo('team portal /me gives canBid false when the live player’s category is full');