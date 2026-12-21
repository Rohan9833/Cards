const mongoose = require("mongoose");
const passwordPlugin = require("../../Utils/passwordPlugin");

const { ObjectId } = mongoose.Schema.Types;

const flmSchema = new mongoose.Schema(
  {
    flmId: { type: String, required: true },
    password: { type: String, required: true },
    flmName: { type: String, required: true },
    company: { type: ObjectId, ref: "Company", required: true, index: true },
    division: { type: ObjectId, ref: "Division", required: true, index: true },
    slm: { type: ObjectId, ref: "SLM", required: true, index: true }, // parent
    MR: [{ type: ObjectId, ref: "MR" }], // children
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

flmSchema.index({ company: 1, flmId: 1 }, { unique: true });
flmSchema.plugin(passwordPlugin);
module.exports = mongoose.model("FLM", flmSchema);
