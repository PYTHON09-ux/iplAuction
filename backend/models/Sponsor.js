const mongoose = require('mongoose');

// Sponsors live in their own collection (not inside AuctionEvent) so the sponsor
// images are never sent along with the viewer's 3-second live polling.
const sponsorSchema = new mongoose.Schema({
  auctionEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'AuctionEvent', required: true, index: true },
  name: { type: String, required: true, trim: true },
  tier: { type: String, enum: ['Title', 'Associate', 'Partner', 'Platinum'], default: 'Partner' },
  order: { type: Number, default: 0 },
  image: { type: Buffer, select: false },   // served from GET /api/sponsors/:id/image
  imageType: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Sponsor', sponsorSchema);