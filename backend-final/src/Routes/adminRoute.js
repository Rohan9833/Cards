const router = require("express").Router();
const multer = require("multer");
const c = require("../Controllers/adminController");
const { protect, allowRoles } = require("../Middleware/auth");

router.post("/login", c.login);

router.use(protect, allowRoles("admin"));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /\.xlsx$/i.test(file.originalname)
      ? cb(null, true)
      : cb(Object.assign(new Error("Only .xlsx files are allowed"), { status: 400 })),
});

router.get("/hierarchy", c.getHierarchy);
router.get("/hierarchy/template", c.downloadTemplate);
router.post("/hierarchy/upload", upload.single("file"), c.uploadHierarchy);
router.get("/logs", c.getLogs);

for (const level of ["tlm", "slm", "flm", "mr"]) {
  router.route(`/${level}`).post(c.createMember(level)).get(c.listMembers(level));
  router.route(`/${level}/:id`).patch(c.updateMember(level)).delete(c.deleteMember(level));
}

module.exports = router;