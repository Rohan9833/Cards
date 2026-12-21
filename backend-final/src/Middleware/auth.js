const jwt = require("jsonwebtoken");
const SuperAdmin = require("../Models/superAdminModel");
const Admin = require("../Models/adminModel");
const TLM = require("../Models/tlmModel");
const SLM = require("../Models/slmModel");
const FLM = require("../Models/flmModel");
const MR = require("../Models/mrModel");

const MODELS = { superadmin: SuperAdmin, admin: Admin, tlm: TLM, slm: SLM, flm: FLM, mr: MR };

exports.protect = async (req, res, next) => {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Not authorized" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  const Model = MODELS[payload.role];
  const user = Model && (await Model.findById(payload.id).select("-password"));
  if (!user || user.isActive === false)
    return res.status(401).json({ message: "Account not found or disabled" });

  req.user = user;
  req.role = payload.role;
  next();
};

exports.allowRoles = (...roles) => (req, res, next) =>
  roles.includes(req.role) ? next() : res.status(403).json({ message: "Forbidden" });