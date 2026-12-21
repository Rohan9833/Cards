const mongoose = require("mongoose");
const passwordPlugin = require("../../Utils/passwordPlugin");

const { ObjectId } = mongoose.Schema.Types;

const slmSchema = new mongoose.Schema(
  {
    slmId: { type: String, required: true },
    password: { type: String, required: true },
    slmName: { type: String, required: true },
    company: { type: ObjectId, ref: "Company", required: true, index: true },
    division: { type: ObjectId, ref: "Division", required: true, index: true },
    tlm: { type: ObjectId, ref: "TLM", required: true, index: true }, // parent
    FLM: [{ type: ObjectId, ref: "FLM" }], // children
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

slmSchema.index({ company: 1, slmId: 1 }, { unique: true });
slmSchema.plugin(passwordPlugin);
module.exports = mongoose.model("SLM", slmSchema);
