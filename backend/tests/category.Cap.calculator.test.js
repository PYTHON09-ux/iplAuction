const test = require('node:test');
const assert = require('node:assert');
const c = require('../utils/auctionBidCalculator');

const event = (caps = {}, on = true) => ({ minBidIncrement: 10, categoryCapEnabled: on, categoryCaps: { batsman: null, bowler: null, allRounder: null, ...caps } });
const P = (role, price) => ({ role, price });
const pool = [P('Batsman', 50), P('Batsman', 60), P('Bowler', 200), P('All-Rounder', 300), P('Wicket-Keeper', 400)];
const power = (o = {}) => c.computeBidPower({ remaining: 1000, minPlayers: 4, maxPlayers: 6, have: 1, pool, caps: {}, counts: {}, playerRole: 'Bowler', ...o });
const bid = (o = {}) => c.validateBid({
  amount: 110, team: { _id: 't1', remainingBudget: 1000, minPlayers: 2, maxPlayers: 5, players: [1] }, event: event({ bowler: 2 }),
  session: { status: 'Active', currentBid: 100, currentBidTeam: 't2', basePrice: 100 }, pool, counts: {}, playerRole: 'Bowler', ...o,
});

test('getCaps: off, missing event, blank and zero', () => {
  assert.equal(c.getCaps(event({ bowler: 2 }, false)), null);
  assert.equal(c.getCaps(null), null);
  assert.deepEqual(c.getCaps(event({ batsman: 0, bowler: 3 })), { Batsman: 0, Bowler: 3 });
  assert.deepEqual(c.getCaps(event({ batsman: '' })), {});
});

test('countRoles and categoryRoom', () => {
  assert.deepEqual(c.countRoles([{ role: 'Bowler' }, { role: 'Bowler' }, { role: 'Batsman' }]), { Bowler: 2, Batsman: 1 });
  assert.equal(c.categoryRoom({ Bowler: 2 }, { Bowler: 1 }, 'Bowler'), 1);
  assert.equal(c.categoryRoom({ Bowler: 2 }, { Bowler: 5 }, 'Bowler'), 0);
  assert.equal(c.categoryRoom({ Bowler: 2 }, {}, 'Wicket-Keeper'), Infinity);
  assert.equal(c.categoryRoom(null, { Bowler: 9 }, 'Bowler'), Infinity);
});

test('no caps: reserve is the plain cheapest players', () => {
  assert.equal(power({ caps: null }).reserve, 110);
});

test('full category is left out of the reserve', () => {
  const p = power({ caps: { Batsman: 1 }, counts: { Batsman: 1 } });
  assert.equal(p.reserve, 500); assert.equal(p.maxBid, 500);
});

test('partly full category is used only up to its remaining places', () => {
  assert.equal(power({ caps: { Batsman: 2 }, counts: { Batsman: 1 } }).reserve, 250);
});

test('the player being bid on uses up a place in the category', () => {
  const p = power({ caps: { Batsman: 1 }, playerRole: 'Batsman' });
  assert.equal(p.reserve, 500);
});

test('full category blocks the bid with maxBid 0', () => {
  const p = power({ caps: { Bowler: 2 }, counts: { Bowler: 2 } });
  assert.equal(p.blocked, 'CATEGORY_FULL'); assert.equal(p.maxBid, 0); assert.equal(p.reserve, 0);
  assert.equal(bid({ counts: { Bowler: 2 } }).code, 'CATEGORY_FULL');
});

test('full squad is reported before full category', () => {
  assert.equal(power({ have: 6, caps: { Bowler: 0 } }).blocked, 'SQUAD_FULL');
});

test('zero cap blocks, blank cap and Wicket-Keeper do not', () => {
  assert.equal(bid({ event: event({ bowler: 0 }) }).code, 'CATEGORY_FULL');
  assert.equal(bid({ event: event() , counts: { Bowler: 50 } }).ok, true);
  assert.equal(bid({ event: event({ batsman: 0, bowler: 0, allRounder: 0 }), playerRole: 'Wicket-Keeper' }).ok, true);
});

test('switch off: saved limits are ignored', () => {
  assert.equal(bid({ event: event({ bowler: 0 }, false) }).ok, true);
});

test('limits make the minimum unreachable: reserve what exists and flag it', () => {
  const p = power({ minPlayers: 6, caps: { Batsman: 0, Bowler: 1, 'All-Rounder': 0 } });
  assert.equal(p.requiredAfter, 4); assert.equal(p.reservedCount, 1); assert.equal(p.reserve, 400);
  assert.equal(p.notEnoughPlayers, true); assert.equal(p.shortfallSlots, 3);
});

test('at the minimum nothing is reserved, but the limit still applies', () => {
  assert.equal(power({ have: 4, caps: { Bowler: 2 } }).maxBid, 1000);
  assert.equal(power({ have: 4, caps: { Bowler: 2 }, counts: { Bowler: 2 } }).maxBid, 0);
});

test('exact maximum accepted, one step above rejected', () => {
  const o = { team: { _id: 't1', remainingBudget: 1000, minPlayers: 3, maxPlayers: 5, players: [1] }, event: event({ batsman: 0 }) };
  assert.equal(bid({ ...o, amount: 800 }).ok, true);
  const r = bid({ ...o, amount: 810 });
  assert.equal(r.code, 'EXCEEDS_MAX_BID'); assert.equal(r.details.maxBid, 800);
});

test('cheapest way to complete the squad respects limits', () => {
  const x = c.computeCompletion({ remaining: 1000, needed: 2, pool, caps: { Batsman: 1 } });
  assert.equal(x.minToComplete, 250); assert.equal(x.spareAfterMinimum, 750);
});