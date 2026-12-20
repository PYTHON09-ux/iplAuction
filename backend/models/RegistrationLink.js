const mongoose = require('mongoose');

// The public "register yourself as a player" link of one auction.
const registrationLinkSchema = new mongoose.Schema({
  auctionEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'AuctionEvent', required: true, unique: true },
  token: { type: String, required: true, unique: true, index: true },
  enabled: { type: Boolean, default: false },       // admin switches the link on and off
  autoApprove: { type: Boolean, default: false },   // true: registrations become players at once
  formFields: { type: Array, default: undefined },   // the customised registration form (see utils/regForm.js)

  // emails to the player ({name} and {event} are filled in)
  emailOnRegister: { type: Boolean, default: true },
  emailOnApprove: { type: Boolean, default: false },
  registerTemplate: { type: String, default: '' },
  approveTemplate: { type: String, default: '' },

  // existing players complete their details on the same link
  updateEnabled: { type: Boolean, default: false },     // existing players can complete their details
  updateFields: { type: [String], default: [] },        // form field keys they may fill
  updateLockFilled: { type: Boolean, default: false },  // true: fields that already have a value are read-only
}, { timestamps: true });

module.exports = mongoose.model('RegistrationLink', registrationLinkSchema);