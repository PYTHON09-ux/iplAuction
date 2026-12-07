const mongoose = require('mongoose');

// One login code per team. Kept in its own collection so the Team model stays untouched.
const teamAccessSchema = new mongoose.Schema({
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, unique: true },
  auctionEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'AuctionEvent', index: true },
  code: { type: String, required: true, unique: true, index: true },
  enabled: { type: Boolean, default: true },
  sessions: [{ token: String, createdAt: { type: Date, default: Date.now }, _id: false }],
}, { timestamps: true });

module.exports = mongoose.model('TeamAccess', teamAccessSchema);