const mongoose = require("mongoose");
const passwordPlugin = require("../../Utils/passwordPlugin");

const { ObjectId } = mongoose.Schema.Types;

const adminSchema = new mongoose.Schema({
  adminId: { type: String, required: true },
  password: { type: String, required: true },
  adminName: { type: String, required: true },
  company: { type: ObjectId, ref: "Company", required: true, index: true },
  division: { type: ObjectId, ref: "Division", required: true, index: true },
  TLM: [{ type: ObjectId, ref: "TLM" }],
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

adminSchema.index({ company: 1, adminId: 1 }, { unique: true });
adminSchema.plugin(passwordPlugin);
module.exports = mongoose.model("Admin", adminSchema);
