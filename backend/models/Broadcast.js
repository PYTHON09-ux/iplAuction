const mongoose = require('mongoose');

/* One document per auction event (keyed by the event's viewer token). */
const broadcastSchema = new mongoose.Schema({
  eventToken: { type: String, required: true, unique: true, uppercase: true, trim: true },

  /* what the big screen shows. 'auto' is the regular loop. */
  mode: { type: String, enum: ['auto', 'purse', 'teams', 'event', 'sponsors', 'players', 'result'], default: 'auto' },
  playersBy: { type: String, default: 'role' },     // 'role', or 'answer:<key>' for a registration form question
  playersValue: { type: String, default: '' },      // '' = every group in turn
  override: { type: Boolean, default: false },      // also replace the live bidding screen
  rev: { type: Number, default: 0 },                // bumps on every controller change

  /* the auctioneer desk */
  auctioneerCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
  outSession: { type: String, default: '' },        // the auction session the "out" marks belong to
  outTeams: { type: [String], default: [] },        // teams the auctioneer marked as out for that player
}, { timestamps: true });

module.exports = mongoose.model('Broadcast', broadcastSchema);