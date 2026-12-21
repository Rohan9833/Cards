const router = require("express").Router();
const c = require("../Controllers/mrController");
const { protect, allowRoles } = require("../Middleware/auth");

router.post("/send-otp", c.sendOtp);
router.post("/verify-otp", c.verifyOtp);

router.use(protect, allowRoles("mr"));

router.get("/scanners", c.getScanners);
router.get("/getScanners", c.getScannersLegacy);
router.post("/scan", c.logScan);
router.get("/my-logs", c.myLogs);

router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;