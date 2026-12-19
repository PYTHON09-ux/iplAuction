const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const Team = require('../models/Team'), Player = require('../models/Player'), Event = require('../models/AuctionEvent'), Sess = require('../models/AuctionSession');

const app = express(); app.use(express.json()); app.use('/api/auction', require('../routes/auction')); app.use('/api/portal', require('../routes/teamPortal'));
const TeamAccess = require('../models/TeamAccess');
const jwt = require('jsonwebtoken');
const ADMIN = jwt.sign({ id: 'admin1' }, process.env.JWT_SECRET || 'dev_secret_change_me', { expiresIn: '1h' });
const post = (p, b) => request(app).post('/api/auction' + p).set('Authorization', `Bearer ${ADMIN}`).send(b);

let ev, A, B, players, session;
async function seed({ budget = 1000, maxPlayers = 3, minPlayers, prices = [100, 100, 100, 100, 100, 100], inc = 10 } = {}) {
  await Promise.all([Team, Player, Event, Sess, TeamAccess, mongoose.model('AuctionRequestLog')].map(m => m.deleteMany({})));
  ev = await Event.create({ name: 'E', defaultBasePrice: 100, minBidIncrement: inc });
  [A, B] = await Team.create([{ name: 'A', shortName: 'A', owner: 'o', auctionEvent: ev._id, budget, remainingBudget: budget, maxPlayers, ...(minPlayers !== undefined && { minPlayers }) }, { name: 'B', shortName: 'B', owner: 'o', auctionEvent: ev._id, budget, remainingBudget: budget, maxPlayers, ...(minPlayers !== undefined && { minPlayers }) }]);
  players = await Player.create(prices.map((p, i) => ({ name: 'P' + i, role: 'Batsman', basePrice: p, auctionEvent: ev._id })));
  const r = await post('/start', { playerId: players[0]._id, auctionEvent: ev._id });
  session = r.body;
}
const reload = async () => ({ A: await Team.findById(A._id), B: await Team.findById(B._id), P: await Player.findById(players[0]._id), S: await Sess.findById(session._id) });

test.before(async () => {
  await new Promise(r => setTimeout(r, 500));
  await mongoose.connect('mongodb://127.0.0.1:27018/auctiontest?replicaSet=rs0&directConnection=true');
  for (const m of mongoose.modelNames()) await mongoose.model(m).createCollection().catch(() => {});
  await mongoose.model('AuctionRequestLog').init();
});
test.after(() => mongoose.disconnect());

test('simultaneous bids on the same price: exactly one wins', async () => {
  await seed();
  const rs = await Promise.all([
    post('/bid', { sessionId: session._id, teamId: A._id, amount: 110 }),
    post('/bid', { sessionId: session._id, teamId: B._id, amount: 110 }),
    post('/bid', { sessionId: session._id, teamId: B._id, amount: 110 }),
  ]);
  const ok = rs.filter(r => r.status === 200).length;
  assert.equal(ok, 1, JSON.stringify(rs.map(r => [r.status, r.body.code])));
  assert.equal((await reload()).S.bids.length, 1);
});

test('duplicate request with the same requestId is processed once', async () => {
  await seed();
  const body = { sessionId: session._id, teamId: A._id, amount: 110, requestId: 'abc-1' };
  const rs = await Promise.all([post('/bid', body), post('/bid', body)]);
  assert.deepEqual(rs.map(r => r.status).sort(), [200, 409]);
  assert.equal((await reload()).S.bids.length, 1);
});

test('self-bid, low bid, insufficient purse, bad amounts rejected', async () => {
  await seed({ budget: 500, maxPlayers: 2 });
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 110 })).status, 200);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 130 })).body.code, 'SELF_BID');
  assert.equal((await post('/bid', { sessionId: session._id, teamId: B._id, amount: 115 })).body.code, 'BID_TOO_LOW');
  assert.equal((await post('/bid', { sessionId: session._id, teamId: B._id, amount: 99999 })).body.code, 'INSUFFICIENT_PURSE');
  for (const a of [120.555, 'x', -1, null]) assert.equal((await post('/bid', { sessionId: session._id, teamId: B._id, amount: a })).body.code, 'INVALID_AMOUNT');
});

test('reserve uses real cheapest prices: cannot strand the squad', async () => {
  // needs 3 players, budget 1000, other available players cost 300 each -> max bid = 1000 - 2*300 = 400
  await seed({ budget: 1000, maxPlayers: 3, prices: [100, 300, 300, 300] });
  const r = await post('/bid', { sessionId: session._id, teamId: A._id, amount: 410 });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'EXCEEDS_MAX_BID'); assert.equal(r.body.details.maxBid, 400);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 400 })).status, 200);
});

test('not enough players left: bid is limited only by what can exist', async () => {
  await seed({ budget: 1000, maxPlayers: 5, prices: [100, 100] });   // needs 5, only 1 other player exists
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 900 })).status, 200);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: B._id, amount: 910 })).body.code, 'EXCEEDS_MAX_BID');
});

test('full squad cannot bid', async () => {
  await seed({ maxPlayers: 1 });
  const other = players[1];
  await Team.updateOne({ _id: A._id }, { $push: { players: other._id } });
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 110 })).body.code, 'SQUAD_FULL');
});

test('sold: purse, roster, player and session all move together; second sold is rejected', async () => {
  await seed();
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 150 });
  const rs = await Promise.all([post('/sold', { sessionId: session._id }), post('/sold', { sessionId: session._id })]);
  assert.deepEqual(rs.map(r => r.status).sort(), [200, 400].sort(), JSON.stringify(rs.map(r => r.body)));
  const s = await reload();
  assert.equal(s.A.remainingBudget, 850); assert.equal(s.A.players.length, 1);
  assert.equal(s.P.status, 'Sold'); assert.equal(String(s.P.team), String(A._id)); assert.equal(s.P.soldPrice, 150);
  assert.equal(s.S.status, 'Sold');
});

test('sold refuses if the team can no longer finish its squad', async () => {
  await seed({ budget: 1000, maxPlayers: 3, prices: [100, 300, 300, 300] });
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 400 });
  await Team.updateOne({ _id: A._id }, { $set: { remainingBudget: 700 } });   // purse edited behind the bid
  const r = await post('/sold', { sessionId: session._id });
  assert.equal(r.status, 409);
  const s = await reload();                                                    // nothing partially applied
  assert.equal(s.A.remainingBudget, 700); assert.equal(s.A.players.length, 0); assert.equal(s.P.status, 'Available'); assert.equal(s.S.status, 'Active');
});

test('sold with insufficient purse is atomic (no half update)', async () => {
  await seed();
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 150 });
  await Team.updateOne({ _id: A._id }, { $set: { remainingBudget: 100 } });
  assert.equal((await post('/sold', { sessionId: session._id })).status, 409);
  const s = await reload();
  assert.equal(s.P.status, 'Available'); assert.equal(s.S.status, 'Active'); assert.equal(s.A.players.length, 0);
});

test('undo: restores previous leader; duplicate undo (requestId / expectedBids) does not pop twice', async () => {
  await seed();
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 110 });
  await post('/bid', { sessionId: session._id, teamId: B._id, amount: 120 });
  const body = { sessionId: session._id, expectedBids: 2, requestId: 'u1' };
  const rs = await Promise.all([post('/undo-bid', body), post('/undo-bid', body)]);
  assert.deepEqual(rs.map(r => r.status).sort(), [200, 409]);
  let s = await reload();
  assert.equal(s.S.bids.length, 1); assert.equal(s.S.currentBid, 110); assert.equal(String(s.S.currentBidTeam), String(A._id));
  assert.equal((await post('/undo-bid', { sessionId: session._id })).status, 200);
  s = await reload();
  assert.equal(s.S.currentBid, 100); assert.equal(s.S.currentBidTeam, null);
  assert.equal((await post('/undo-bid', { sessionId: session._id })).body.code, 'NO_BIDS');
});

test('bid-batch: validates each op, keeps ops before failure, rejects stale/duplicate', async () => {
  await seed({ budget: 500, maxPlayers: 2 });
  let r = await post('/bid-batch', { sessionId: session._id, ops: [
    { type: 'bid', teamId: A._id, amount: 110 }, { type: 'bid', teamId: B._id, amount: 120 },
    { type: 'bid', teamId: B._id, amount: 130 },       // self bid -> fails
    { type: 'bid', teamId: A._id, amount: 140 } ] });
  assert.equal(r.status, 409); assert.equal(r.body.code, 'SELF_BID'); assert.equal(r.body.applied, 2);
  let s = await reload(); assert.equal(s.S.bids.length, 2); assert.equal(s.S.currentBid, 120);
  r = await post('/bid-batch', { sessionId: session._id, expectedBids: 0, ops: [{ type: 'bid', teamId: A._id, amount: 130 }] });
  assert.equal(r.body.code, 'STALE_BID');
  r = await post('/bid-batch', { sessionId: session._id, requestId: 'b1', ops: [{ type: 'undo' }, { type: 'bid', teamId: B._id, amount: 120 }] });
  assert.equal(r.status, 200);
  r = await post('/bid-batch', { sessionId: session._id, requestId: 'b1', ops: [{ type: 'undo' }] });
  assert.equal(r.body.code, 'DUPLICATE_REQUEST');
  s = await reload(); assert.equal(s.S.bids.length, 2);
});

test('reset-player: refunds once, removes from roster, repeat/concurrent reset never double refunds', async () => {
  await seed();
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 150 });
  await post('/sold', { sessionId: session._id });
  const rs = await Promise.all([post('/reset-player', { playerId: players[0]._id }), post('/reset-player', { playerId: players[0]._id })]);
  assert.ok(rs.every(r => r.status === 200), JSON.stringify(rs.map(r => r.body)));
  const s = await reload();
  assert.equal(s.A.remainingBudget, 1000); assert.equal(s.A.players.length, 0);
  assert.equal(s.P.status, 'Available'); assert.equal(s.P.team, null);
  assert.equal((await post('/reset-player', { playerId: players[0]._id })).body.refunded, 0);
  assert.equal((await reload()).A.remainingBudget, 1000);
});

test('reset-player refuses while the player is on the block; unsold then reset works', async () => {
  await seed();
  assert.equal((await post('/reset-player', { playerId: players[0]._id })).body.code, 'PLAYER_ON_BLOCK');
  assert.equal((await post('/unsold', { sessionId: session._id })).status, 200);
  assert.equal((await post('/unsold', { sessionId: session._id })).status, 400);
  assert.equal((await reload()).P.status, 'Unsold');
  assert.equal((await post('/reset-player', { playerId: players[0]._id })).status, 200);
  assert.equal((await reload()).P.status, 'Available');
});

test('pause cannot revive a closed session', async () => {
  await seed();
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 110 });
  await post('/sold', { sessionId: session._id });
  assert.equal((await post('/pause', { sessionId: session._id })).status, 400);
  assert.equal((await reload()).S.status, 'Sold');
});

test('money invariant after a full mini auction', async () => {
  await seed({ budget: 1000, maxPlayers: 3, prices: [100, 100, 100, 100] });
  const sold = async (i, team, amt) => {
    const r = await post('/start', { playerId: players[i]._id, auctionEvent: ev._id });
    await post('/bid', { sessionId: r.body._id, teamId: team._id, amount: amt });
    return post('/sold', { sessionId: r.body._id });
  };
  session = (await Sess.findOne({ status: 'Active' })); await post('/unsold', { sessionId: session._id });
  assert.equal((await sold(1, A, 300)).status, 200);
  assert.equal((await sold(2, A, 400)).status, 200);
  const t = await Team.findById(A._id);
  assert.equal(t.budget - t.remainingBudget, 700);
  const spentByPlayers = (await Player.find({ team: A._id })).reduce((s, p) => s + p.soldPrice, 0);
  assert.equal(spentByPlayers, 700);
});

test('real schema: bid timestamp default is applied, decimals and mixed-category prices work', async () => {
  // base-price categories 200 / 100 / 50; team needs 3 -> reserve 2 cheapest = 100 -> max bid 900
  await seed({ budget: 1000, maxPlayers: 3, prices: [200, 200, 100, 50, 50, 100], inc: 0.5 });
  let r = await post('/bid', { sessionId: session._id, teamId: A._id, amount: 900.5 });
  assert.equal(r.body.code, 'EXCEEDS_MAX_BID'); assert.equal(r.body.details.maxBid, 900);
  r = await post('/bid', { sessionId: session._id, teamId: A._id, amount: 200.5 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok((await reload()).S.bids[0].timestamp instanceof Date);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: B._id, amount: 200.75 })).body.code, 'BID_TOO_LOW');
  r = await post('/bid', { sessionId: session._id, teamId: B._id, amount: 201 });
  assert.equal(r.status, 200, 'bid201 ' + JSON.stringify(r.body));
  r = await post('/sold', { sessionId: session._id });
  assert.equal(r.status, 200, 'sold ' + JSON.stringify(r.body));
  assert.equal((await reload()).B.remainingBudget, 799);
});

test('sold works with decimal purse (no float drift lockout)', async () => {
  await seed({ budget: 10, maxPlayers: 2, prices: [1, 1, 1], inc: 0.1 });
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 3.3 });
  assert.equal((await post('/sold', { sessionId: session._id })).status, 200);
  const s = await reload();
  assert.ok(Math.abs(s.A.remainingBudget - 6.7) < 1e-9);
});

/* ───── Option B: minPlayers / maxPlayers ───── */
test('B: below minimum, purse is held back only for the minimum squad', async () => {
  // min 2, max 4, empty squad, others cost 100 each -> after this player 1 more is needed -> reserve 100
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 4, prices: [100, 100, 100, 100, 100] });
  let r = await post('/bid', { sessionId: session._id, teamId: A._id, amount: 910 });
  assert.equal(r.body.code, 'EXCEEDS_MAX_BID'); assert.equal(r.body.details.maxBid, 900);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 900 })).status, 200);
});

test('B: once the minimum is reached the whole purse can be bid; cap at maxPlayers still blocks', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 3, prices: [100, 100, 100, 100, 100] });
  await Team.updateOne({ _id: A._id }, { $set: { players: [players[3]._id, players[4]._id], remainingBudget: 700 } });  // has 2 = min
  let r = await post('/bid', { sessionId: session._id, teamId: A._id, amount: 700 });
  assert.equal(r.status, 200, JSON.stringify(r.body));                       // nothing reserved
  assert.equal((await post('/sold', { sessionId: session._id })).status, 200);   // sold even though purse is now 0
  const s = await reload(); assert.equal(s.A.remainingBudget, 0); assert.equal(s.A.players.length, 3);
  // now at max: cannot bid on the next player
  await post('/start', { playerId: players[1]._id, auctionEvent: ev._id });
  const live = await Sess.findOne({ status: 'Active' });
  assert.equal((await post('/bid', { sessionId: live._id, teamId: A._id, amount: 100 })).body.code, 'SQUAD_FULL');
});

test('B: /sold refuses a price that would leave the team unable to reach its minimum', async () => {
  await seed({ budget: 1000, minPlayers: 3, maxPlayers: 5, prices: [100, 300, 300, 300] });
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 400 });   // valid: reserve 2 x 300 = 600
  await Team.updateOne({ _id: A._id }, { $set: { remainingBudget: 700 } });      // purse edited behind the bid
  const r = await post('/sold', { sessionId: session._id });
  assert.equal(r.status, 409); assert.equal(r.body.code, 'SQUAD_NOT_COMPLETABLE');
  const s = await reload(); assert.equal(s.A.players.length, 0); assert.equal(s.P.status, 'Available'); assert.equal(s.S.status, 'Active');
});

test('B: bid-batch uses the same minimum-squad rule', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 4, prices: [100, 100, 100] });
  const r = await post('/bid-batch', { sessionId: session._id, ops: [{ type: 'bid', teamId: A._id, amount: 900 }, { type: 'bid', teamId: B._id, amount: 950 }] });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'EXCEEDS_MAX_BID'); assert.equal(r.body.applied, 1);
});

test('B: team portal /me reports min/max, reserve for the minimum only, and live nextBid / canBid', async () => {
  await seed({ budget: 1000, minPlayers: 3, maxPlayers: 5, prices: [100, 200, 300, 400, 500] });
  await post('/bid', { sessionId: session._id, teamId: B._id, amount: 120 });
  await TeamAccess.create({ team: A._id, auctionEvent: ev._id, code: 'ABC234', sessions: [{ token: 'tok', createdAt: new Date() }] });
  const r = await request(app).get('/api/portal/me').set('Authorization', 'Bearer tok');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.squad.max, 5); assert.equal(r.body.squad.min, 3);
  assert.equal(r.body.squad.needed, 5); assert.equal(r.body.squad.requiredMore, 3);
  // live player is players[0]; others 200,300,400,500; after winning him 2 more needed -> reserve 200+300
  assert.equal(r.body.bidPower.reserve, 500); assert.equal(r.body.bidPower.maxBid, 500); assert.equal(r.body.bidPower.reservedSlots, 2);
  assert.equal(r.body.live.nextBid, 130); assert.equal(r.body.live.canBid, true);
  // cheapest way to reach the minimum uses the whole available list (3 cheapest = 100+200+300)
  assert.equal(r.body.bidPower.minToComplete, 600);
  for (const k of ['purse', 'event', 'upcoming', 'team']) assert.ok(k in r.body);           // existing shape kept
  // when the leading price is above what the team can bid, canBid turns false
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 130 });
  await post('/bid', { sessionId: session._id, teamId: B._id, amount: 500 });
  const r2 = await request(app).get('/api/portal/me').set('Authorization', 'Bearer tok');
  assert.equal(r2.body.live.nextBid, 510); assert.equal(r2.body.live.canBid, false);
});

test('B: /me for a team that reached its minimum has no reserve', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 4, prices: [100, 200, 300, 400, 500] });
  await Team.updateOne({ _id: A._id }, { $set: { players: [players[3]._id, players[4]._id], remainingBudget: 900 } });
  await TeamAccess.create({ team: A._id, auctionEvent: ev._id, code: 'ABC234', sessions: [{ token: 'tok', createdAt: new Date() }] });
  const r = await request(app).get('/api/portal/me').set('Authorization', 'Bearer tok');
  assert.equal(r.body.squad.requiredMore, 0); assert.equal(r.body.squad.needed, 2);
  assert.equal(r.body.bidPower.reserve, 0); assert.equal(r.body.bidPower.maxBid, 900); assert.equal(r.body.bidPower.notEnoughPlayers, false);
});

test('portal flow with real TeamAccess + rateLimit: login with code -> /me -> logout -> /me rejected', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 4, prices: [100, 200, 300] });
  await TeamAccess.create({ team: A._id, auctionEvent: ev._id, code: 'ZX7K2M' });
  let r = await request(app).post('/api/portal/login').send({ code: 'zx7-k2m' });      // lower case and dash are cleaned
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const token = r.body.token;
  r = await request(app).get('/api/portal/me').set('Authorization', `Bearer ${token}`);
  assert.equal(r.status, 200); assert.equal(r.body.squad.min, 2); assert.equal(r.body.squad.max, 4);
  assert.equal((await request(app).post('/api/portal/logout').set('Authorization', `Bearer ${token}`)).status, 200);
  assert.equal((await request(app).get('/api/portal/me').set('Authorization', `Bearer ${token}`)).status, 401);
  assert.equal((await request(app).post('/api/portal/login').send({ code: 'WRONG1' })).status, 401);
});

test('auth: every money-moving route rejects missing, forged, expired and team-portal tokens', async () => {
  await seed();
  const routes = ['/bid', '/bid-batch', '/sold', '/unsold', '/undo-bid', '/pause', '/reset-player', '/start'];
  const body = { sessionId: session._id, teamId: A._id, amount: 110, ops: [{ type: 'undo' }], playerId: players[1]._id };
  const forged = jwt.sign({ id: 'x' }, 'wrong-secret');
  const expired = jwt.sign({ id: 'admin1' }, process.env.JWT_SECRET || 'dev_secret_change_me', { expiresIn: -10 });
  await TeamAccess.create({ team: A._id, auctionEvent: ev._id, code: 'QWER23', sessions: [{ token: 'team-session-token', createdAt: new Date() }] });
  for (const r of routes) {
    for (const h of [undefined, 'Bearer ', `Bearer ${forged}`, `Bearer ${expired}`, 'Bearer team-session-token']) {
      const q = request(app).post('/api/auction' + r); if (h !== undefined) q.set('Authorization', h);
      assert.equal((await q.send(body)).status, 401, `${r} with ${h}`);
    }
  }
  const s = await reload();                                   // nothing was changed by any rejected call
  assert.equal(s.S.bids.length, 0); assert.equal(s.S.status, 'Active'); assert.equal(s.A.remainingBudget, 1000);
});

test('auth: an admin JWT is not a team session (portal /me rejects it)', async () => {
  await seed();
  assert.equal((await request(app).get('/api/portal/me').set('Authorization', `Bearer ${ADMIN}`)).status, 401);
});

/* ───── admin screen support: /bid-power and the retry protocol Auction.jsx uses ───── */
const get = (p, auth = true) => { const q = request(app).get('/api/auction' + p); return auth ? q.set('Authorization', `Bearer ${ADMIN}`) : q; };

test('bid-power: exactly the boundary /bid enforces (max accepted, anything above rejected)', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 4, prices: [100, 300, 300, 300, 300] });
  const r = await get(`/bid-power?auctionEvent=${ev._id}`);
  assert.equal(r.status, 200); assert.equal(r.body.sessionId, String(session._id)); assert.equal(r.body.minBidIncrement, 10);
  const a = r.body.teams.find(t => t.teamId === String(A._id));
  assert.equal(a.maxBid, 700); assert.equal(a.reserve, 300); assert.equal(a.requiredAfter, 1); assert.equal(a.min, 2); assert.equal(a.max, 4);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: a.maxBid })).status, 200);
  const b = await post('/bid', { sessionId: session._id, teamId: B._id, amount: a.maxBid + 10 });
  assert.equal(b.body.code, 'EXCEEDS_MAX_BID'); assert.equal(b.body.details.maxBid, a.maxBid);
  assert.equal((await get(`/bid-power?sessionId=${session._id}`)).body.teams.length, 2);   // also works by sessionId
});

test('bid-power: the player on the block is not counted as one of the "others" a team must afford', async () => {
  // live player is the cheap one (100); the others cost 400 each. If the live player were counted the
  // reserve would be 100+400 = 500 and the limit 500; the real reserve is 400+400 = 800 and the limit 200.
  await seed({ budget: 1000, minPlayers: 3, maxPlayers: 3, prices: [100, 400, 400] });
  const a = (await get(`/bid-power?auctionEvent=${ev._id}`)).body.teams.find(t => t.teamId === String(A._id));
  assert.equal(a.maxBid, 200);
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 210 })).body.code, 'EXCEEDS_MAX_BID');
  assert.equal((await post('/bid', { sessionId: session._id, teamId: A._id, amount: 200 })).status, 200);
});

test('bid-power: requires admin auth; works with no live session; bad ids give 400', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 4, prices: [100, 200, 300] });
  assert.equal((await get('/bid-power', false)).status, 401);
  await post('/unsold', { sessionId: session._id });
  const r = await get(`/bid-power?auctionEvent=${ev._id}`);
  assert.equal(r.status, 200); assert.equal(r.body.sessionId, null); assert.equal(r.body.teams.length, 2);
  assert.equal((await get('/bid-power?auctionEvent=nope')).status, 400);
});

test('admin screen protocol: lost-response retry with the same requestId is applied once, counters stay in step', async () => {
  await seed({ budget: 5000, minPlayers: 2, maxPlayers: 4, prices: [100, 100, 100, 100, 100] });
  let serverBids = 0;                                   // what Auction.jsx tracks in serverBidsRef
  const ops1 = [{ type: 'bid', teamId: A._id, amount: 110 }, { type: 'bid', teamId: B._id, amount: 120 }, { type: 'bid', teamId: A._id, amount: 130 }, { type: 'undo' }];
  const body1 = { sessionId: session._id, ops: ops1, requestId: 'batch-1', expectedBids: serverBids };
  let r = await post('/bid-batch', body1);                                         // attempt 1 reaches the server...
  assert.equal(r.status, 200); assert.equal(r.body.applied, 4);
  // ...but the response is "lost", so the screen retries with the SAME requestId and the SAME expectedBids
  r = await post('/bid-batch', body1);
  assert.equal(r.status, 409); assert.equal(r.body.code, 'DUPLICATE_REQUEST');     // screen treats this as success
  serverBids += ops1.reduce((n, o) => n + (o.type === 'undo' ? -1 : 1), 0);       // 2
  let s = await reload();
  assert.equal(s.S.bids.length, serverBids); assert.equal(s.S.currentBid, 120);   // nothing applied twice
  // next batch uses the updated counter
  r = await post('/bid-batch', { sessionId: session._id, ops: [{ type: 'bid', teamId: A._id, amount: 140 }], requestId: 'batch-2', expectedBids: serverBids });
  assert.equal(r.status, 200); assert.equal(r.body.bids, serverBids + 1); serverBids = r.body.bids;
  // a screen with an outdated count (e.g. second admin tab) is refused and changes nothing
  r = await post('/bid-batch', { sessionId: session._id, ops: [{ type: 'bid', teamId: B._id, amount: 150 }], requestId: 'batch-3', expectedBids: serverBids - 1 });
  assert.equal(r.body.code, 'STALE_BID');
  s = await reload(); assert.equal(s.S.bids.length, 3); assert.equal(s.S.currentBid, 140);
  // that rejected request did not "use up" its id: a corrected retry with the same id works
  r = await post('/bid-batch', { sessionId: session._id, ops: [{ type: 'bid', teamId: B._id, amount: 150 }], requestId: 'batch-3', expectedBids: serverBids });
  assert.equal(r.status, 200);
});

test('admin screen protocol: Confirm tapped twice records the sale once; second reply is DUPLICATE_REQUEST', async () => {
  await seed({ budget: 1000, minPlayers: 2, maxPlayers: 3, prices: [100, 100, 100] });
  await post('/bid', { sessionId: session._id, teamId: A._id, amount: 200 });
  const first = await post('/sold', { sessionId: session._id, requestId: 'sale-1' });
  const again = await post('/sold', { sessionId: session._id, requestId: 'sale-1' });
  assert.equal(first.status, 200); assert.equal(again.status, 409); assert.equal(again.body.code, 'DUPLICATE_REQUEST');
  const s = await reload(); assert.equal(s.A.remainingBudget, 800); assert.equal(s.A.players.length, 1);
});