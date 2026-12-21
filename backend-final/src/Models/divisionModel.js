const mongoose = require("mongoose");

const divisionSchema = new mongoose.Schema({
  company: { type: mongoose.Schema.Types.ObjectId, ref: "Company", required: true, index: true },
  name: { type: String, required: true, trim: true },
  divisionCode: { type: String, required: true, uppercase: true, trim: true },
  isActive: { type: Boolean, default: true },
  // on/off switch per scanner, controlled from superadmin (per division).
  // Keys are Scanner.key values, e.g. { rotate: true, puzzle: false }.
  // Any key not present counts as OFF. Not a fixed list any more, so new
  // scanners need no schema change.
  scanners: { type: Object, default: {} },
  Admin: [{ type: mongoose.Schema.Types.ObjectId, ref: "Admin" }],
}, { timestamps: true, minimize: false });

// divisionCode is globally unique: admins sign in with it alone
divisionSchema.index({ divisionCode: 1 }, { unique: true });

module.exports = mongoose.model("Division", divisionSchema);
