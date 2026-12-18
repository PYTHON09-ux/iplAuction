const mongoose = require('mongoose');

// A player's self registration. The mobile number lives only here (admin only),
// the Player collection stays public-safe.
const registrationSchema = new mongoose.Schema({
  auctionEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'AuctionEvent', required: true, index: true },
  name: { type: String, required: true, trim: true },
  mobile: { type: String, required: true },
  role: { type: String, enum: ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'], required: true },
  battingStyle: { type: String, enum: ['Right-Hand', 'Left-Hand'], default: 'Right-Hand' },
  bowlingStyle: { type: String, default: 'Right-Arm' },
  nationality: { type: String, default: 'Indian' },
  // mother's name is compulsory for every new registration (unless the admin switched the field off)
  motherName: {
    type: String, trim: true, default: '',
    required: [function () { return this.isNew && !(this.$locals && this.$locals.motherOptional); }, "Mother's name is required"],
  },
  email: { type: String, trim: true, lowercase: true, default: '' },
  // answers to the custom fields of the form, with the label as it was when the player registered
  answers: [{ key: String, label: String, value: String, _id: false }],
  age: { type: Number, default: 22 },
  jerseyNumber: { type: Number, default: null },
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
    channel: { type: String, enum: ['sms', 'call', 'email'] },
    kind: { type: String, enum: ['registered', 'approved'] },
    status: { type: String, enum: ['sent', 'failed'] },
    sid: String,
    error: String,
    at: { type: Date, default: Date.now },
    _id: false,
  }],
}, { timestamps: true });

module.exports = mongoose.model('PlayerRegistration', registrationSchema);