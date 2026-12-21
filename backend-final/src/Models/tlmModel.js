const mongoose = require("mongoose");
const passwordPlugin = require("../../Utils/passwordPlugin");

const { ObjectId } = mongoose.Schema.Types;

const tlmSchema = new mongoose.Schema(
  {
    tlmId: { type: String, required: true },
    password: { type: String, required: true },
    tlmName: { type: String, required: true },
    company: { type: ObjectId, ref: "Company", required: true, index: true },
    division: { type: ObjectId, ref: "Division", required: true, index: true },
    admin: { type: ObjectId, ref: "Admin", required: true, index: true }, // parent
    SLM: [{ type: ObjectId, ref: "SLM" }], // children
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

tlmSchema.index({ company: 1, tlmId: 1 }, { unique: true });
tlmSchema.plugin(passwordPlugin);
module.exports = mongoose.model("TLM", tlmSchema);
