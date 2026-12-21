const mongoose = require("mongoose");
const { ENGINES, ACCENTS, PREVIEWS } = require("../../Utils/constants");

// One document per scanner shown in the app. Which divisions get it is still
// controlled by Division.scanners[key] (true/false).
const scannerSchema = new mongoose.Schema({
  key: {
    type: String, required: true, unique: true, lowercase: true, trim: true,
    match: /^[a-z0-9_-]{2,40}$/,
  },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "", trim: true },
  icon: { type: String, default: "ScanLine" },        // lucide icon name (app has a whitelist)
  accent: { type: String, enum: ACCENTS, default: "blue" },
  preview: { type: String, enum: PREVIEWS, default: "card" },
  previewImage: { type: String, default: "" },        // optional https URL for the tile
  order: { type: Number, default: 0 },
  engine: { type: String, enum: ENGINES, required: true },
  config: { type: mongoose.Schema.Types.Mixed, default: {} },
  minAppVersion: { type: String, default: "1.0.0", match: /^\d+\.\d+\.\d+$/ },
  isActive: { type: Boolean, default: true },         // false = hidden from everyone
}, { timestamps: true, minimize: false });

module.exports = mongoose.model("Scanner", scannerSchema);
