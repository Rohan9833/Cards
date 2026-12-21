const router = require("express").Router();
const c = require("../Controllers/superAdminController");
const { protect, allowRoles } = require("../Middleware/auth");

router.post("/login", c.login);

router.use(protect, allowRoles("superadmin"));

router.route("/company").post(c.createCompany).get(c.getCompanies);
router.route("/company/:id").get(c.getCompany).patch(c.updateCompany);
router.patch("/division/:id/scanners", c.updateScanners);

// scanner catalogue: add a scanner / change its config without an app update
router.route("/scanners").get(c.getScannerCatalogue).post(c.createScanner);
router.route("/scanners/:key").patch(c.updateScanner).delete(c.deleteScanner);

router.route("/company/:companyId/division").post(c.createDivision).get(c.getDivisions);
router.patch("/division/:id", c.updateDivision);

router.route("/division/:divisionId/admin").post(c.createAdmin).get(c.getAdmins);

module.exports = router;