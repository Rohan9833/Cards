const router = require("express").Router();
const c = require("../Controllers/mrController");
const { protect, allowRoles } = require("../Middleware/auth");

router.post("/send-otp", c.sendOtp);
router.post("/verify-otp", c.verifyOtp);

// Password reset endpoints must be public because the user is not logged in.
router.post("/forgot-password", c.forgotPassword);
router.post("/reset-password", c.resetPassword);

router.use(protect, allowRoles("mr"));

router.get("/scanners", c.getScanners);
router.get("/getScanners", c.getScannersLegacy);
router.post("/scan", c.logScan);
router.get("/my-logs", c.myLogs);


module.exports = router;