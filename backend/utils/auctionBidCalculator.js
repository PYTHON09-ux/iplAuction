/**
 * auctionBidCalculator.js
 * Single source of truth for bid maths. Pure functions, no DB access.
 * Used by /me (display), /bid and /bid-batch (enforcement) and the final check in /sold.
 *
 * Squad rule (Option B):
 *   - minPlayers: the squad a team MUST be able to complete. Purse is reserved only for this.
 *   - maxPlayers: the hard cap. A team at maxPlayers cannot bid. Above minPlayers nothing is reserved.
 *
 * Fields relied on: Team.{remainingBudget,minPlayers,maxPlayers,players},
 * Player.basePrice, AuctionEvent.minBidIncrement,
 * AuctionSession.{status,currentBid,currentBidTeam,basePrice}.
 * Money is handled to 2 decimals. Bid amounts with more decimals are rejected, never rounded.
 */

const r2 = (x) => Math.round(x * 100) / 100;      // removes 0.1 + 0.2 style drift

/** Coerce to a non-negative amount with at most 2 decimals, or return null. */
function toMoney(v) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e12) return null;
  const cents = Math.round(n * 100);
  return Math.abs(n * 100 - cents) > 1e-6 ? null : cents / 100;
}

/** Sum of the n cheapest prices (n clamped to the pool size). */
function cheapestSum(prices, n) {
  const sorted = prices.map(p => p || 0).sort((a, b) => a - b);
  return r2(sorted.slice(0, Math.max(0, n)).reduce((s, v) => s + v, 0));
}

/** { min, max } for a team. A missing/invalid minPlayers means "same as max"; min can never exceed max. */
function squadRules({ minPlayers, maxPlayers }) {
  const max = Math.max(0, Math.floor(Number(maxPlayers)) || 0);
  const m = Number(minPlayers);
  const min = Number.isFinite(m) && m >= 0 ? Math.floor(m) : max;
  return { min: Math.min(min, max), max };
}

/**
 * How much a team may bid on ONE player while still being able to reach its minimum squad.
 *
 * @param {number}   a.remaining   team.remainingBudget
 * @param {number}   a.minPlayers  team.minPlayers
 * @param {number}   a.maxPlayers  team.maxPlayers
 * @param {number}   a.have        team.players.length
 * @param {number[]} a.poolPrices  basePrice of every OTHER eligible available player
 *                                 (the player being bid on must NOT be in this list)
 */
function computeBidPower({ remaining, minPlayers, maxPlayers, have, poolPrices }) {
  const { min, max } = squadRules({ minPlayers, maxPlayers });
  const needed = Math.max(0, max - have);                 // free slots up to the cap
  const requiredMore = Math.max(0, min - have);           // players still needed to reach the minimum
  if (needed === 0) {
    return { min, max, needed, requiredMore: 0, requiredAfter: 0, slotsAfterThis: 0, reservedCount: 0, reserve: 0,
             maxBid: 0, shortfallSlots: 0, notEnoughPlayers: false, poolSize: poolPrices.length };
  }
  const requiredAfter = Math.max(0, requiredMore - 1);    // minimum slots still open once THIS player is won
  // Reserve the real cheapest prices left, not a flat guess. If the pool is too small only what exists
  // can be reserved, otherwise the team would be locked out of a minimum it can never reach anyway.
  const reservedCount = Math.min(requiredAfter, poolPrices.length);
  const reserve = cheapestSum(poolPrices, reservedCount);
  return {
    min, max, needed, requiredMore, requiredAfter,
    slotsAfterThis: requiredAfter,                        // kept as an alias for older callers
    reservedCount, reserve,
    maxBid: r2(Math.max(0, remaining - reserve)),
    shortfallSlots: requiredAfter - reservedCount,
    notEnoughPlayers: requiredAfter > poolPrices.length,
    poolSize: poolPrices.length,
  };
}

/** Configured increment; if an event has none (or 0) a bid must still beat the current one by the smallest unit. */
const effectiveIncrement = (event) => { const i = toMoney(event?.minBidIncrement); return i && i > 0 ? i : 0.01; };

/** Lowest legal amount for the next bid. */
function computeNextBid({ session, event }) {
  const inc = effectiveIncrement(event);
  if (!session.currentBidTeam) return Math.max(toMoney(session.basePrice) || 0, toMoney(session.currentBid) || 0);
  return r2((toMoney(session.currentBid) || 0) + inc);
}

/**
 * Full validation. Returns { ok:true, amount, nextBid, power } or { ok:false, status, code, message, details }.
 * Call it again inside the transaction with freshly read documents.
 */
function validateBid({ amount, expectedCurrentBid, team, event, session, poolPrices }) {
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

  const power = computeBidPower({
    remaining, minPlayers: team.minPlayers, maxPlayers: team.maxPlayers, have: team.players.length, poolPrices,
  });
  if (power.needed === 0) return fail(409, 'SQUAD_FULL', 'Your squad is already full');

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

/** Cheapest way to reach the minimum squad, for the portal's "how it is worked out" panel. */
function computeCompletion({ remaining, needed, allPoolPrices }) {
  const n = Math.min(needed, allPoolPrices.length);
  const minToComplete = cheapestSum(allPoolPrices, n);
  return { minToComplete, spareAfterMinimum: r2(remaining - minToComplete) };
}

module.exports = { r2, toMoney, cheapestSum, squadRules, effectiveIncrement, computeBidPower, computeNextBid, computeCompletion, validateBid };