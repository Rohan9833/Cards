const mongoose = require("mongoose");
const passwordPlugin = require("../../Utils/passwordPlugin");

const { ObjectId } = mongoose.Schema.Types;

const mrSchema = new mongoose.Schema(
  {
    mrId: { type: String, required: true },
    password: { type: String, required: true },
    mrName: { type: String, required: true },
    company: { type: ObjectId, ref: "Company", required: true, index: true },
    division: { type: ObjectId, ref: "Division", required: true, index: true },
    flm: { type: ObjectId, ref: "FLM", required: true, index: true }, // parent
    deviceId: { type: String },
    email: { type: String, lowercase: true, trim: true },
    otp: { type: String, select: false },
    otpExpires: { type: Date },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

mrSchema.index({ company: 1, mrId: 1 }, { unique: true });
mrSchema.plugin(passwordPlugin);
module.exports = mongoose.model("MR", mrSchema);
