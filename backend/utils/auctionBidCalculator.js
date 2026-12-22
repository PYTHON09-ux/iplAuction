/**
 * auctionBidCalculator.js
 * Single source of truth for bid maths. Pure functions, no DB access.
 *
 * Squad rule: purse is reserved only to reach minPlayers; maxPlayers is the hard cap.
 * Category rule (optional per auction): a team may hold at most N players of a category.
 *   - A team whose category is full cannot bid on a player of that category.
 *   - The reserve only counts players the team is still allowed to buy.
 * Roles without a cap (e.g. Wicket-Keeper) are unlimited.
 * Money is handled to 2 decimals. Bid amounts with more decimals are rejected, never rounded.
 */

const CAP_KEYS = { 'Batsman': 'batsman', 'Bowler': 'bowler', 'All-Rounder': 'allRounder' };

const r2 = (x) => Math.round(x * 100) / 100;

function toMoney(v) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e12) return null;
  const cents = Math.round(n * 100);
  return Math.abs(n * 100 - cents) > 1e-6 ? null : cents / 100;
}

/** { Batsman: 4, ... } or null when capping is off. A blank cap means "no limit". */
function getCaps(event) {
  if (!event?.categoryCapEnabled) return null;
  const caps = {};
  for (const [role, key] of Object.entries(CAP_KEYS)) {
    const v = event.categoryCaps?.[key];
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) caps[role] = Math.max(0, Math.floor(Number(v)));
  }
  return caps;
}

/** [{ role }] -> { Batsman: 2, Bowler: 1 } */
const countRoles = (players) => players.reduce((c, p) => { c[p.role] = (c[p.role] || 0) + 1; return c; }, {});

/** How many more players of this role the team may take. */
const categoryRoom = (caps, counts, role) =>
  caps && caps[role] !== undefined ? Math.max(0, caps[role] - (counts[role] || 0)) : Infinity;

/** Cheapest n players the team is allowed to take. pool = [{ price, role }] */
function pickCheapest(pool, n, caps = null, counts = {}) {
  const used = { ...counts };
  let sum = 0, count = 0;
  for (const p of [...pool].sort((a, b) => (a.price || 0) - (b.price || 0))) {
    if (count >= n) break;
    if (categoryRoom(caps, used, p.role) <= 0) continue;
    used[p.role] = (used[p.role] || 0) + 1;
    sum += p.price || 0;
    count++;
  }
  return { sum: r2(sum), count };
}

const cheapestSum = (prices, n) => pickCheapest(prices.map(price => ({ price })), n).sum;

function squadRules({ minPlayers, maxPlayers }) {
  const max = Math.max(0, Math.floor(Number(maxPlayers)) || 0);
  const m = Number(minPlayers);
  const min = Number.isFinite(m) && m >= 0 ? Math.floor(m) : max;
  return { min: Math.min(min, max), max };
}

/**
 * How much a team may bid on ONE player and still reach its minimum squad.
 * pool = every OTHER available player as { price, role }
 * counts = the team's current players per role, playerRole = role of the player on the block
 */
function computeBidPower({ remaining, minPlayers, maxPlayers, have, pool, poolPrices = [], caps = null, counts = {}, playerRole }) {
  const players = pool || poolPrices.map(price => ({ price }));
  const { min, max } = squadRules({ minPlayers, maxPlayers });
  const needed = Math.max(0, max - have);
  const requiredMore = Math.max(0, min - have);
  const blocked = needed === 0 ? 'SQUAD_FULL'
    : playerRole && categoryRoom(caps, counts, playerRole) <= 0 ? 'CATEGORY_FULL' : null;

  // once this player is won, their category has one place less
  const after = playerRole ? { ...counts, [playerRole]: (counts[playerRole] || 0) + 1 } : counts;
  const requiredAfter = blocked ? 0 : Math.max(0, requiredMore - 1);
  const { sum: reserve, count: reservedCount } = reserveFor(players, requiredAfter, caps, after);

  return {
    min, max, needed, requiredMore, requiredAfter, blocked,
    slotsAfterThis: requiredAfter,
    reservedCount, reserve,
    maxBid: blocked ? 0 : r2(Math.max(0, remaining - reserve)),
    shortfallSlots: requiredAfter - reservedCount,
    notEnoughPlayers: reservedCount < requiredAfter,
    poolSize: players.length,
  };
}

const effectiveIncrement = (event) => { const i = toMoney(event?.minBidIncrement); return i && i > 0 ? i : 0.01; };

function computeNextBid({ session, event }) {
  if (!session.currentBidTeam) return Math.max(toMoney(session.basePrice) || 0, toMoney(session.currentBid) || 0);
  return r2((toMoney(session.currentBid) || 0) + effectiveIncrement(event));
}

function validateBid({ amount, expectedCurrentBid, team, event, session, pool, poolPrices, counts, playerRole }) {
  const fail = (status, code, message, details = {}) => ({ ok: false, status, code, message, details });

  if (!session || !['Active', 'Paused'].includes(session.status)) return fail(409, 'NO_ACTIVE_SESSION', 'No player is on the block');
  if (session.status !== 'Active') return fail(409, 'AUCTION_PAUSED', 'The auction is paused');

  const amt = toMoney(amount);
  if (amt === null || amt <= 0) return fail(400, 'INVALID_AMOUNT', 'Bid must be a positive amount with at most 2 decimals');

  if (expectedCurrentBid !== undefined && expectedCurrentBid !== null) {
    const exp = toMoney(expectedCurrentBid);
    if (exp === null || exp !== (toMoney(session.currentBid) || 0)) {
      return fail(409, 'STALE_BID', 'The current bid has changed. Review the new price and bid again', { currentBid: session.currentBid });
    }
  }
  if (session.currentBidTeam && String(session.currentBidTeam) === String(team._id)) {
    return fail(409, 'SELF_BID', 'Your team already holds the highest bid');
  }

  const remaining = r2(Number(team.remainingBudget));
  if (!Number.isFinite(remaining) || remaining < 0) return fail(500, 'BAD_PURSE', 'Team purse is invalid, contact the organiser');

  const caps = getCaps(event);
  const power = computeBidPower({
    remaining, minPlayers: team.minPlayers, maxPlayers: team.maxPlayers, have: team.players.length,
    pool, poolPrices, caps, counts, playerRole,
  });
  if (power.blocked === 'SQUAD_FULL') return fail(409, 'SQUAD_FULL', 'Your squad is already full');
  if (power.blocked === 'CATEGORY_FULL') {
    return fail(409, 'CATEGORY_FULL', `${team.name} already has the maximum ${caps[playerRole]} ${playerRole} players`);
  }

  const nextBid = computeNextBid({ session, event });
  if (amt < nextBid) {
    return fail(400, 'BID_TOO_LOW', `Minimum bid is ${nextBid}`, { nextBid, minBidIncrement: effectiveIncrement(event) });
  }
  if (amt > remaining) return fail(400, 'INSUFFICIENT_PURSE', 'Bid is more than your remaining purse', { remaining });
  if (amt > power.maxBid) {
    return fail(400, 'EXCEEDS_MAX_BID',
      `Highest bid you can place is ${power.maxBid}, so your team can still reach its minimum squad of ${power.min}`,
      { maxBid: power.maxBid, reserve: power.reserve, requiredAfter: power.requiredAfter, minPlayers: power.min, slotsAfterThis: power.requiredAfter });
  }
  return { ok: true, amount: amt, nextBid, power };
}

function computeCompletion({ remaining, needed, allPoolPrices = [], pool, caps = null, counts = {} }) {
const minToComplete = reserveFor(pool || allPoolPrices.map(price => ({ price })), needed, caps, counts).sum;
  return { minToComplete, spareAfterMinimum: r2(remaining - minToComplete) };
}

// new code 
const PRIORITY = ['All-Rounder', 'Batsman', 'Bowler', 'Wicket-Keeper'];

/** Fill n slots category by category in priority order, cheapest players inside each category. */
function pickByPriority(pool, n, caps = null, counts = {}) {
  let sum = 0, count = 0;
  for (const role of PRIORITY) {
    if (count >= n) break;
    const room = Math.min(categoryRoom(caps, counts, role), n - count);
    const prices = pool.filter(p => p.role === role).map(p => p.price || 0)
      .sort((a, b) => a - b).slice(0, room);
    sum += prices.reduce((a, b) => a + b, 0);
    count += prices.length;
  }
  return { sum: r2(sum), count };
}

// use priority fill when capping is on, plain cheapest when it is off
const reserveFor = (pool, n, caps, counts) =>
  caps ? pickByPriority(pool, n, caps, counts) : pickCheapest(pool, n, caps, counts);

module.exports = { CAP_KEYS, r2, toMoney, getCaps, countRoles, categoryRoom, pickCheapest, cheapestSum, squadRules, effectiveIncrement, computeBidPower, computeNextBid, computeCompletion, validateBid, pickCheapest, pickByPriority, reserveFor };