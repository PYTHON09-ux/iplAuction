const mongoose = require('mongoose');

// One row per processed write request. The unique key is what makes a repeated
// request (double click, network retry) impossible to apply twice.
// Rows delete themselves after 24 hours.
const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },   // "<route>:<requestId>"
  createdAt: { type: Date, default: Date.now, expires: 24 * 60 * 60 },
});

module.exports = mongoose.models.AuctionRequestLog || mongoose.model('AuctionRequestLog', schema);