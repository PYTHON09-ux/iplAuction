const mongoose = require('mongoose');

// The public "register yourself as a player" link of one auction.
const registrationLinkSchema = new mongoose.Schema({
  auctionEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'AuctionEvent', required: true, unique: true },
  token: { type: String, required: true, unique: true, index: true },
  enabled: { type: Boolean, default: false },       // admin switches the link on and off
  autoApprove: { type: Boolean, default: false },   // true: registrations become players at once
  // messages to the player (sent through Twilio when it is configured on the server)
  formFields: { type: Array, default: undefined },   // the customised registration form (see utils/regForm.js)
  smsOnRegister: { type: Boolean, default: true },
  callOnRegister: { type: Boolean, default: false },
  smsOnApprove: { type: Boolean, default: false },
  smsTemplate: { type: String, default: '' },        // {name} and {event} are filled in
  callTemplate: { type: String, default: '' },
  approveTemplate: { type: String, default: '' },

  updateEnabled: { type: Boolean, default: false },     // existing players can complete their details
  updateFields: { type: [String], default: [] },        // form field keys they may fill
  updateLockFilled: { type: Boolean, default: false },  // true: fields that already have a value are read-only
}, { timestamps: true });

module.exports = mongoose.model('RegistrationLink', registrationLinkSchema);