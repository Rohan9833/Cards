const MR = require("../Models/mrModel");
const Company = require("../Models/companyModel");
const Division = require("../Models/divisionModel");
const ScanLog = require("../Models/scanLogModel");
const Scanner = require("../Models/scannerModel");
const { compare } = require("../../Utils/semver");
const { signToken } = require("../../Utils/authHelpers");
const crypto = require("crypto");
const { generateOTP, sendOtpEmail, sendPasswordResetEmail } = require("../../Utils/otp");

const OTP_TTL_MS = 5 * 60 * 1000;

// POST /api/mr/send-otp  { companyCode, mrId }
exports.sendOtp = async (req, res) => {
  const { companyCode, mrId } = req.body;
  if (!companyCode || !mrId)
    return res.status(400).json({ message: "companyCode and mrId are required" });

  const company = await Company.findOne({ companyCode: companyCode.toUpperCase() });
  if (!company || !company.isActive)
    return res.status(401).json({ message: "Invalid credentials" });

  const mr = await MR.findOne({ company: company._id, mrId });
  if (!mr || !mr.isActive)
    return res.status(401).json({ message: "Invalid credentials" });
  if (!mr.email)
    return res.status(400).json({ message: "No email registered for this MR" });

  const otp = generateOTP();
  mr.otp = otp;
  mr.otpExpires = new Date(Date.now() + OTP_TTL_MS);
  await mr.save();

  await sendOtpEmail(mr.email, otp);
  res.json({ message: "OTP sent successfully" });
};

// POST /api/mr/verify-otp  { companyCode, mrId, otp }
exports.verifyOtp = async (req, res) => {
  const { companyCode, mrId, otp } = req.body;
  if (!companyCode || !mrId || !otp)
    return res.status(400).json({ message: "companyCode, mrId and otp are required" });

  const company = await Company.findOne({ companyCode: companyCode.toUpperCase() });
  if (!company || !company.isActive)
    return res.status(401).json({ message: "Invalid credentials" });

  const mr = await MR.findOne({ company: company._id, mrId }).select("+otp");
  if (
    !mr || !mr.isActive ||
    !mr.otp || !mr.otpExpires || mr.otpExpires < new Date() ||
    mr.otp !== String(otp)
  )
    return res.status(400).json({ message: "Invalid or expired OTP" });

  mr.otp = undefined;
  mr.otpExpires = undefined;
  await mr.save();

  const data = mr.toObject();
  delete data.password;
  const division = await Division.findById(mr.division);
  res.json({ token: signToken(mr, "mr"), role: "mr", user: data, scanners: division?.scanners });
};

// Loads the MR's company + division, or sends the 403 itself and returns null.
const loadActiveDivision = async (req, res) => {
  const company = await Company.findById(req.user.company);
  if (!company || !company.isActive) {
    res.status(403).json({ message: "Company disabled" });
    return null;
  }
  const division = await Division.findById(req.user.division);
  if (!division || !division.isActive) {
    res.status(403).json({ message: "Division disabled" });
    return null;
  }
  return division;
};

// GET /api/mr/scanners   (header: x-app-version: 1.2.0)
// The app builds its home screen from this. Every active scanner is listed;
//   enabled        -> switched on for this MR's division
//   updateRequired -> the installed app is older than the scanner's minAppVersion
// The app additionally treats an unknown `engine` as "update required".
exports.getScanners = async (req, res) => {
  const division = await loadActiveDivision(req, res);
  if (!division) return;

  const appVersion = req.headers["x-app-version"]; // absent -> don't gate
  const flags = division.scanners || {};
  const scanners = await Scanner.find({ isActive: true })
    .sort({ order: 1, createdAt: 1 })
    .select("-__v -createdAt -updatedAt -isActive")
    .lean();

  res.json({
    scanners: scanners.map(({ _id, ...s }) => ({
      ...s,
      enabled: flags[s.key] === true,
      updateRequired: !!appVersion && compare(appVersion, s.minAppVersion) < 0,
    })),
  });
};

// GET /api/mr/getScanners  -- legacy shape { rotate: true, ... } for app
// versions already in the stores, which call this path.
exports.getScannersLegacy = async (req, res) => {
  const division = await loadActiveDivision(req, res);
  if (!division) return;
  res.json(division.scanners || {});
};

// body: { scannerType, meta? }
exports.logScan = async (req, res) => {
  const { scannerType, meta } = req.body;
  if (typeof scannerType !== "string" || !scannerType)
    return res.status(400).json({ message: "Invalid scannerType" });

  const key = scannerType.toLowerCase();
  if (!(await Scanner.exists({ key, isActive: true })))
    return res.status(400).json({ message: "Invalid scannerType" });

  const division = await loadActiveDivision(req, res);
  if (!division) return;
  if (division.scanners?.[key] !== true)
    return res.status(403).json({ message: "This scanner is not enabled for your division" });

  const log = await ScanLog.create({
    mr: req.user._id,
    company: req.user.company,
    division: req.user.division,
    scannerType: key,
    meta,
  });
  res.status(201).json(log);
};

exports.myLogs = async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const logs = await ScanLog.find({ mr: req.user._id })
    .sort({ scannedAt: -1 }).skip((page - 1) * limit).limit(limit);
  res.json(logs);
};


exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    // Always return the same response to avoid revealing
    // whether an account exists.
    const genericResponse = {
      message:
        "If an account exists with this email, a password reset link has been sent.",
    };

    if (!email) {
      return res.status(200).json(genericResponse);
    }

    const user = await MR.findOne({ email });

    if (!user) {
      return res.status(200).json(genericResponse);
    }

    // Generate secure random token
    const rawToken = crypto.randomBytes(32).toString("hex");

    // Store only the hash
    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    // 30 minutes
    const expiresAt = new Date(
      Date.now() + 30 * 60 * 1000
    );

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = expiresAt;

    await user.save();

    // IMPORTANT:
    // Change this to your actual frontend URL.
    const resetUrl =
      `${process.env.FRONTEND_URL}/reset-password?token=${rawToken}`;

    await sendPasswordResetEmail(email, resetUrl);

    return res.status(200).json(genericResponse);
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      message: "Unable to process password reset request.",
    });
  }
};



exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword, confirmPassword } = req.body;

    if (!token) {
      return res.status(400).json({
        message: "Reset token is required.",
      });
    }

    if (!newPassword || !confirmPassword) {
      return res.status(400).json({
        message: "New password and confirm password are required.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match.",
      });
    }

    // Hash the token received from the URL
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await MR.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select(
      "+passwordResetToken +passwordResetExpires"
    );

    if (!user) {
      return res.status(400).json({
        message: "Reset link is invalid or has expired.",
      });
    }

    // passwordPlugin will automatically bcrypt this password
    user.password = newPassword;

    // Make the reset token one-time-use
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();

    return res.status(200).json({
      message:
        "Password reset successfully. You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      message: "Unable to reset password.",
    });
  }
};