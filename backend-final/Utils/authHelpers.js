const jwt = require("jsonwebtoken");
const Company = require("../src/Models/companyModel");

const signToken = (user, role) =>
  jwt.sign({ id: user._id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || "30d",
  });

// Shared login for admin / tlm / slm / flm / mr.
// IDs are unique per company, so login needs companyCode + id + password.
const loginFor = (Model, role, idField) => async (req, res) => {
  const { companyCode, id, password } = req.body;
  if (!companyCode || !id || !password)
    return res.status(400).json({ message: "companyCode, id and password are required" });

  const company = await Company.findOne({ companyCode: companyCode.toUpperCase() });
  if (!company || !company.isActive)
    return res.status(401).json({ message: "Invalid credentials" });

  const user = await Model.findOne({ company: company._id, [idField]: id });
  if (!user || !user.isActive || !(await user.comparePassword(password)))
    return res.status(401).json({ message: "Invalid credentials" });

  const data = user.toObject();
  delete data.password;
  res.json({ token: signToken(user, role), role, user: data, scanners: company.scanners });
};

module.exports = { signToken, loginFor };