/**
 * Indexes for the queries the auction runs all the time (viewer feed, team portal, bidding, login).
 * Without them MongoDB reads whole collections; on Atlas free tier that is slow and eats the shared CPU.
 * Safe to run on every start: creating an index that already exists does nothing.
 *   call once after mongoose connects:  ensureIndexes().catch(console.error)
 */
const Player = require('../models/Player');
const Team = require('../models/Team');
const AuctionSession = require('../models/AuctionSession');
const TeamAccess = require('../models/TeamAccess');

async function ensureIndexes() {
  const jobs = [
    [Player, { auctionEvent: 1, status: 1 }],        // available players, stats, viewer feed
    [Player, { team: 1 }],                           // roster / reset
    [Team, { auctionEvent: 1 }],                     // teams of an auction
    [AuctionSession, { auctionEvent: 1, status: 1 }],// the live session, history
    [AuctionSession, { player: 1 }],                 // sales of a player
    [TeamAccess, { 'sessions.token': 1 }],           // every team portal request looks its session up by token
  ];
  const out = [];
  for (const [Model, keys] of jobs) {
    try { out.push(await Model.collection.createIndex(keys)); }
    catch (e) { console.warn(`Index ${JSON.stringify(keys)} on ${Model.collection.collectionName} skipped: ${e.message}`); }
  }
  return out;
}

module.exports = ensureIndexes;
