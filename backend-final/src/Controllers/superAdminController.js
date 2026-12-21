const SuperAdmin = require("../Models/superAdminModel");
const Company = require("../Models/companyModel");
const Division = require("../Models/divisionModel");
const Admin = require("../Models/adminModel");
const Scanner = require("../Models/scannerModel");
const { validateConfig } = require("../../Utils/scannerConfig");
const { signToken } = require("../../Utils/authHelpers");

exports.login = async (req, res) => {
  const { id, password } = req.body;
  const sa = await SuperAdmin.findOne({ superAdminId: id });
  if (!sa || !(await sa.comparePassword(password)))
    return res.status(401).json({ message: "Invalid credentials" });
  res.json({ token: signToken(sa, "superadmin"), name: sa.name });
};

/* ---------- Company ---------- */
exports.createCompany = async (req, res) => {
  const { name, companyCode } = req.body;
  const company = await Company.create({ name, companyCode });
  res.status(201).json(company);
};

exports.getCompanies = async (req, res) => {
  res.json(await Company.find().sort({ createdAt: -1 }));
};

exports.getCompany = async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) return res.status(404).json({ message: "Company not found" });
  res.json(company);
};

exports.updateCompany = async (req, res) => {
  const { name, isActive } = req.body;
  const company = await Company.findByIdAndUpdate(
    req.params.id,
    { $set: { ...(name !== undefined && { name }), ...(isActive !== undefined && { isActive }) } },
    { new: true, runValidators: true }
  );
  if (!company) return res.status(404).json({ message: "Company not found" });
  res.json(company);
};

// body: { sequence: true, rotate: false, ... }  (only send the ones you want to change)
// Keys must be existing Scanner keys.
exports.updateScanners = async (req, res) => {
  const known = new Set(await Scanner.distinct("key"));
  const set = {};
  for (const [k, v] of Object.entries(req.body || {})) {
    if (known.has(k) && typeof v === "boolean") set[`scanners.${k}`] = v;
  }
  if (!Object.keys(set).length)
    return res.status(400).json({ message: `Send booleans for: ${[...known].join(", ")}` });

  const division = await Division.findByIdAndUpdate(req.params.id, { $set: set }, { new: true });
  if (!division) return res.status(404).json({ message: "Division not found" });
  res.json(division.scanners);
};

/* ---------- Scanner catalogue (what the app shows) ---------- */
const SCANNER_FIELDS = [
  "title", "description", "icon", "accent", "preview", "previewImage",
  "order", "engine", "config", "minAppVersion", "isActive",
];
const pickScanner = (body) =>
  Object.fromEntries(SCANNER_FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

exports.getScannerCatalogue = async (req, res) => {
  res.json(await Scanner.find().sort({ order: 1, createdAt: 1 }));
};

// body: { key, title, engine, config, description?, icon?, accent?, preview?, previewImage?, order?, minAppVersion? }
exports.createScanner = async (req, res) => {
  const { key, engine, config } = req.body;
  const errors = validateConfig(engine, config);
  if (errors.length) return res.status(400).json({ message: "Invalid config", errors });
  const scanner = await Scanner.create({ key, ...pickScanner(req.body) });
  res.status(201).json(scanner);
};

// Partial update. If engine or config changes the config is re-validated.
exports.updateScanner = async (req, res) => {
  const scanner = await Scanner.findOne({ key: req.params.key.toLowerCase() });
  if (!scanner) return res.status(404).json({ message: "Scanner not found" });

  const engine = req.body.engine ?? scanner.engine;
  const config = req.body.config ?? scanner.config;
  const errors = validateConfig(engine, config);
  if (errors.length) return res.status(400).json({ message: "Invalid config", errors });

  scanner.set(pickScanner(req.body));
  if (req.body.config !== undefined) scanner.markModified("config");
  await scanner.save();
  res.json(scanner);
};

// Soft delete: hides it from every app. Scan logs keep their scannerType.
exports.deleteScanner = async (req, res) => {
  const scanner = await Scanner.findOneAndUpdate(
    { key: req.params.key.toLowerCase() }, { $set: { isActive: false } }, { new: true });
  if (!scanner) return res.status(404).json({ message: "Scanner not found" });
  res.json(scanner);
};

/* ---------- Division ---------- */
exports.createDivision = async (req, res) => {
  const company = await Company.findById(req.params.companyId);
  if (!company) return res.status(404).json({ message: "Company not found" });
  const { name, divisionCode, scanners } = req.body;
  // keep only known scanner keys with boolean values
  const known = new Set(await Scanner.distinct("key"));
  const flags = Object.fromEntries(
    Object.entries(scanners || {}).filter(([k, v]) => known.has(k) && typeof v === "boolean"));
  const division = await Division.create({ company: company._id, name, divisionCode, scanners: flags });
  res.status(201).json(division);
};

exports.getDivisions = async (req, res) => {
  res.json(await Division.find({ company: req.params.companyId }).sort({ createdAt: -1 }));
};

exports.updateDivision = async (req, res) => {
  const { name, isActive } = req.body;
  const division = await Division.findByIdAndUpdate(
    req.params.id,
    { $set: { ...(name !== undefined && { name }), ...(isActive !== undefined && { isActive }) } },
    { new: true, runValidators: true }
  );
  if (!division) return res.status(404).json({ message: "Division not found" });
  res.json(division);
};

/* ---------- Admin (top of a division's hierarchy) ---------- */
exports.createAdmin = async (req, res) => {
  const division = await Division.findById(req.params.divisionId);
  if (!division) return res.status(404).json({ message: "Division not found" });
  const { adminId, adminName, password } = req.body;
  const admin = await Admin.create({
    adminId, adminName, password,
    company: division.company,
    division: division._id,
  });
  await Division.findByIdAndUpdate(division._id, { $push: { Admin: admin._id } });
  const data = admin.toObject();
  delete data.password;
  res.status(201).json(data);
};

exports.getAdmins = async (req, res) => {
  res.json(await Admin.find({ division: req.params.divisionId }).select("-password"));
};