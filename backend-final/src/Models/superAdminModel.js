const mongoose = require("mongoose");
const passwordPlugin = require("../../Utils/passwordPlugin");

const superAdminSchema = new mongoose.Schema({
  superAdminId: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
}, { timestamps: true });

superAdminSchema.plugin(passwordPlugin);
module.exports = mongoose.model("SuperAdmin", superAdminSchema);
