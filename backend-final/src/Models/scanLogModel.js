const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

const scanLogSchema = new mongoose.Schema({
  mr: { type: ObjectId, ref: "MR", required: true },
  company: { type: ObjectId, ref: "Company", required: true },
  division: { type: ObjectId, ref: "Division", required: true },
  // Scanner.key. Validated against the Scanner collection when logging,
  // so there is no hard-coded enum to edit for new scanners.
  scannerType: { type: String, required: true, lowercase: true, trim: true },
  scannedAt: { type: Date, default: Date.now },
  meta: { type: mongoose.Schema.Types.Mixed }, // card id, result, device info etc.
});

scanLogSchema.index({ mr: 1, scannedAt: -1 });
scanLogSchema.index({ company: 1, scannedAt: -1 });
scanLogSchema.index({ division: 1, scannerType: 1, scannedAt: -1 });

module.exports = mongoose.model("ScanLog", scanLogSchema);
