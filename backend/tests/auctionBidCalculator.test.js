const test = require('node:test');
const assert = require('node:assert');
const c = require('../utils/auctionBidCalculator');

const team = (o = {}) => ({ _id: 't1', remainingBudget: 1000, maxPlayers: 5, players: [1, 2], ...o });
const event = { minBidIncrement: 10, defaultBasePrice: 50 };
const sess = (o = {}) => ({ status: 'Active', currentBid: 100, currentBidTeam: 't2', basePrice: 100, ...o });
const run = (o = {}) => c.validateBid({ amount: 110, team: team(), event, session: sess(), poolPrices: [50, 60, 70, 200], ...o });

test('reserve uses real cheapest prices, not a flat base', () => {
  const p = c.computeBidPower({ remaining: 1000, maxPlayers: 5, have: 2, poolPrices: [50, 60, 70, 500] });
  assert.equal(p.needed, 3); assert.equal(p.reserve, 110); assert.equal(p.maxBid, 890);
});
test('expensive pool lowers max bid (flat base would have over-allowed)', () => {
  const p = c.computeBidPower({ remaining: 1000, maxPlayers: 5, have: 2, poolPrices: [300, 400, 500] });
  assert.equal(p.maxBid, 300);
});
test('last slot: whole purse is bidable', () => {
  const p = c.computeBidPower({ remaining: 400, maxPlayers: 5, have: 4, poolPrices: [100] });
  assert.equal(p.maxBid, 400);
});
test('full squad -> maxBid 0 and SQUAD_FULL', () => {
  assert.equal(c.computeBidPower({ remaining: 400, maxPlayers: 5, have: 5, poolPrices: [] }).maxBid, 0);
  assert.equal(run({ team: team({ players: [1,2,3,4,5] }) }).code, 'SQUAD_FULL');
});
test('insufficient eligible players: reserve only what exists, flag it', () => {
  const p = c.computeBidPower({ remaining: 1000, maxPlayers: 6, have: 2, poolPrices: [50, 60] });
  assert.equal(p.notEnoughPlayers, true); assert.equal(p.reserve, 110); assert.equal(p.shortfallSlots, 1);
});
test('insufficient purse rejected', () => {
  assert.equal(run({ amount: 2000, team: team({ remainingBudget: 500 }) }).code, 'INSUFFICIENT_PURSE');
});
test('bid above max (would strand squad) rejected', () => {
  const r = run({ amount: 800, team: team({ remainingBudget: 900 }), poolPrices: [300, 300, 300] });
  assert.equal(r.code, 'EXCEEDS_MAX_BID'); assert.equal(r.details.maxBid, 300);
});
test('increment: below next bid rejected, exact accepted', () => {
  assert.equal(run({ amount: 105 }).code, 'BID_TOO_LOW');
  assert.equal(run({ amount: 110 }).ok, true);
});
test('first bid may equal base price', () => {
  assert.equal(run({ amount: 100, session: sess({ currentBidTeam: null }) }).ok, true);
});
test('self-bid rejected', () => {
  assert.equal(run({ session: sess({ currentBidTeam: 't1' }) }).code, 'SELF_BID');
});
test('stale expected bid rejected (outdated screen)', () => {
  assert.equal(run({ expectedCurrentBid: 90 }).code, 'STALE_BID');
  assert.equal(run({ expectedCurrentBid: 100 }).ok, true);
});
test('non-integer / NaN / negative / paused', () => {
  for (const a of [110.555, NaN, -5, '12abc', null, undefined]) assert.equal(run({ amount: a }).code, 'INVALID_AMOUNT');
  assert.equal(run({ session: sess({ status: 'Paused' }) }).code, 'AUCTION_PAUSED');
});
test('purse below cheapest squad is reported as negative spare', () => {
  const x = c.computeCompletion({ remaining: 100, needed: 3, allPoolPrices: [50, 60, 70] });
  assert.equal(x.minToComplete, 180); assert.equal(x.spareAfterMinimum, -80);
});

test('unset or zero increment still forces a strictly higher bid', () => {
  for (const ev of [{}, { minBidIncrement: 0 }, { minBidIncrement: undefined }]) {
    assert.equal(run({ amount: 100, event: ev }).code, 'BID_TOO_LOW');
    assert.equal(run({ amount: 100.01, event: ev }).ok, true);
  }
});
test('2-decimal amounts work, 3-decimal amounts are rejected', () => {
  assert.equal(run({ team: team({ remainingBudget: 1000.5 }) }).ok, true);
  assert.equal(run({ amount: 110.5 }).ok, true);
  assert.equal(run({ amount: 110.555 }).code, 'INVALID_AMOUNT');
});
test('no floating point drift in reserve (0.1 + 0.2)', () => {
  assert.equal(c.cheapestSum([0.1, 0.2], 2), 0.3);
  assert.equal(c.computeBidPower({ remaining: 1, maxPlayers: 3, have: 0, poolPrices: [0.1, 0.2] }).maxBid, 0.7);
});
test('mixed category base prices: reserve takes the cheapest, whatever the category', () => {
  // categories by base price: 200 / 100 / 50. needs 3 -> reserve the 2 cheapest (50+50)
  const p = c.computeBidPower({ remaining: 600, maxPlayers: 3, have: 0, poolPrices: [200, 200, 100, 50, 50] });
  assert.equal(p.reserve, 100); assert.equal(p.maxBid, 500);
  // only expensive categories left -> reserve is larger
  assert.equal(c.computeBidPower({ remaining: 600, maxPlayers: 3, have: 0, poolPrices: [200, 200, 200] }).maxBid, 200);
});

/* ───── Option B: reserve for minPlayers, cap at maxPlayers ───── */
test('B: reserve covers only players still needed to reach the minimum', () => {
  // min 9, max 11, has 6 -> needs 3 more to reach min; after this one 2 more -> reserve 2 cheapest
  const p = c.computeBidPower({ remaining: 1000, minPlayers: 9, maxPlayers: 11, have: 6, poolPrices: [50, 60, 70, 500] });
  assert.equal(p.requiredMore, 3); assert.equal(p.requiredAfter, 2); assert.equal(p.reserve, 110); assert.equal(p.maxBid, 890);
  assert.equal(p.needed, 5);                         // places up to the cap
});
test('B: at the minimum nothing is reserved, whole purse can be bid', () => {
  const p = c.computeBidPower({ remaining: 400, minPlayers: 9, maxPlayers: 11, have: 9, poolPrices: [50, 60, 70] });
  assert.equal(p.reserve, 0); assert.equal(p.maxBid, 400); assert.equal(p.needed, 2);
});
test('B: the player that reaches the minimum needs no reserve either', () => {
  const p = c.computeBidPower({ remaining: 400, minPlayers: 9, maxPlayers: 11, have: 8, poolPrices: [50, 60, 70] });
  assert.equal(p.requiredMore, 1); assert.equal(p.requiredAfter, 0); assert.equal(p.maxBid, 400);
});
test('B: at maxPlayers nobody can bid, even though min is lower', () => {
  assert.equal(c.computeBidPower({ remaining: 400, minPlayers: 9, maxPlayers: 11, have: 11, poolPrices: [] }).maxBid, 0);
  const r = c.validateBid({ amount: 110, team: { _id: 't1', remainingBudget: 1000, minPlayers: 2, maxPlayers: 3, players: [1, 2, 3] },
    event, session: sess(), poolPrices: [50] });
  assert.equal(r.code, 'SQUAD_FULL');
});
test('B: minPlayers above maxPlayers is clamped, missing minPlayers means max', () => {
  assert.deepEqual(c.squadRules({ minPlayers: 20, maxPlayers: 11 }), { min: 11, max: 11 });
  assert.deepEqual(c.squadRules({ minPlayers: undefined, maxPlayers: 11 }), { min: 11, max: 11 });
  assert.deepEqual(c.squadRules({ minPlayers: -3, maxPlayers: 11 }), { min: 11, max: 11 });
});
test('B: not enough players left to reach the minimum -> reserve what exists, flag it', () => {
  const p = c.computeBidPower({ remaining: 1000, minPlayers: 9, maxPlayers: 11, have: 6, poolPrices: [50, 60] });
  assert.equal(p.requiredAfter, 2); assert.equal(p.notEnoughPlayers, false);
  const q = c.computeBidPower({ remaining: 1000, minPlayers: 9, maxPlayers: 11, have: 5, poolPrices: [50, 60] });
  assert.equal(q.requiredAfter, 3); assert.equal(q.notEnoughPlayers, true); assert.equal(q.shortfallSlots, 1); assert.equal(q.reserve, 110);
});
test('B: validateBid uses the minimum-squad reserve', () => {
  const t = { _id: 't1', remainingBudget: 500, minPlayers: 3, maxPlayers: 5, players: [1] };   // needs 2 more to min, 1 after this
  const r = c.validateBid({ amount: 460, team: t, event, session: sess(), poolPrices: [50, 60, 300] });
  assert.equal(r.code, 'EXCEEDS_MAX_BID'); assert.equal(r.details.maxBid, 450);
  assert.equal(c.validateBid({ amount: 450, team: t, event, session: sess(), poolPrices: [50, 60, 300] }).ok, true);
});