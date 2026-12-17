const mongoose = require('mongoose');

const JERSEY_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];

// A player's self registration. The mobile number, email and mother's name live only here (admin only),
// the Player collection stays public-safe.
const registrationSchema = new mongoose.Schema({
  auctionEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'AuctionEvent', required: true, index: true },
  name: { type: String, required: true, trim: true },
  // Mandatory on the public form (checked in the route). Kept optional in the schema so registrations
  // made before this field existed can still be approved, rejected or saved.
  motherName: { type: String, default: '', trim: true },
  mobile: { type: String, required: true },
  email: { type: String, default: '', trim: true, lowercase: true },
  role: { type: String, enum: ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'], required: true },
  battingStyle: { type: String, enum: ['Right-Hand', 'Left-Hand'], default: 'Right-Hand' },
  bowlingStyle: { type: String, default: 'Right-Arm' },
  nationality: { type: String, default: 'Indian' },
  age: { type: Number, default: 22 },
  jerseyNumber: { type: Number, default: null },
  jerseySize: { type: String, enum: ['', ...JERSEY_SIZES], default: '' },
  imageUrl: { type: String, default: '' },
  imagePublicId: { type: String, default: '' },
  stats: {
    matches: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    average: { type: Number, default: 0 },
  },
  statsSource: { type: String, enum: ['none', 'cricheroes', 'admin'], default: 'none' },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending', index: true },
  player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
  notifications: [{
    // 'sms' and 'call' stay in the list only so older records still save
    channel: { type: String, enum: ['email', 'sms', 'call'] },
    kind: { type: String, enum: ['registered', 'approved'] },
    status: { type: String, enum: ['sent', 'failed'] },
    sid: String,
    error: String,
    at: { type: Date, default: Date.now },
    _id: false,
  }],
}, { timestamps: true });

module.exports = mongoose.model('PlayerRegistration', registrationSchema);
module.exports.JERSEY_SIZES = JERSEY_SIZES;