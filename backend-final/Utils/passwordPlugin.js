const bcrypt = require("bcryptjs");

// Hashes `password` on save and adds comparePassword()
module.exports = function passwordPlugin(schema) {
  schema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 10);
  });

  schema.methods.comparePassword = function (plain) {
    return bcrypt.compare(plain, this.password);
  };
};