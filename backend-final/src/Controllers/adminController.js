const Admin = require("../Models/adminModel");
const TLM = require("../Models/tlmModel");
const SLM = require("../Models/slmModel");
const FLM = require("../Models/flmModel");
const MR = require("../Models/mrModel");
const ScanLog = require("../Models/scanLogModel");
const Division = require("../Models/divisionModel");
const { signToken } = require("../../Utils/authHelpers");
const { readRows, templateBuffer } = require("../../Utils/excel");

// POST /api/admin/login  { divisionCode, id, password }
exports.login = async (req, res) => {
  const { divisionCode, id, password } = req.body;
  if (!divisionCode || !id || !password)
    return res.status(400).json({ message: "divisionCode, id and password are required" });

  const division = await Division.findOne({ divisionCode: divisionCode.toUpperCase() });
  if (!division || !division.isActive)
    return res.status(401).json({ message: "Invalid credentials" });

  const admin = await Admin.findOne({ division: division._id, adminId: id });
  if (!admin || !admin.isActive || !(await admin.comparePassword(password)))
    return res.status(401).json({ message: "Invalid credentials" });

  const data = admin.toObject();
  delete data.password;
  res.json({ token: signToken(admin, "admin"), role: "admin", user: data, scanners: division.scanners });
};

/*
  One config drives create / list / update / delete for every level.
  parent === null means the parent is the logged-in admin.
*/
const LEVELS = {
  tlm: { Model: TLM, idField: "tlmId", nameField: "tlmName", parent: null, parentField: "admin", childArr: "TLM", kidsField: "SLM" },
  slm: { Model: SLM, idField: "slmId", nameField: "slmName", parent: TLM,  parentField: "tlm",   childArr: "SLM", kidsField: "FLM" },
  flm: { Model: FLM, idField: "flmId", nameField: "flmName", parent: SLM,  parentField: "slm",   childArr: "FLM", kidsField: "MR" },
  mr:  { Model: MR,  idField: "mrId",  nameField: "mrName",  parent: FLM,  parentField: "flm",   childArr: "MR",  kidsField: null },
};

// body: { id, name, password, parentId }   (parentId not needed for tlm)
exports.createMember = (level) => async (req, res) => {
  const L = LEVELS[level];
  const { id, name, password, parentId } = req.body;
  if (!id || !name || !password)
    return res.status(400).json({ message: "id, name and password are required" });

  let parentDoc = req.user; // tlm -> the admin himself
  if (L.parent) {
    parentDoc = await L.parent.findOne({ _id: parentId, division: req.user.division });
    if (!parentDoc) return res.status(404).json({ message: "Parent not found in your division" });
  }

  const doc = await L.Model.create({
    [L.idField]: id,
    [L.nameField]: name,
    password,
    company: req.user.company,
    division: req.user.division,
    [L.parentField]: parentDoc._id,
  });

  // keep the parent's children array in sync
  const ParentModel = L.parent || Admin;
  await ParentModel.findByIdAndUpdate(parentDoc._id, { $push: { [L.childArr]: doc._id } });

  const data = doc.toObject();
  delete data.password;
  res.status(201).json(data);
};

// optional ?parentId=  to list only the children of one parent
exports.listMembers = (level) => async (req, res) => {
  const L = LEVELS[level];
  const q = { division: req.user.division };
  if (req.query.parentId) q[L.parentField] = req.query.parentId;
  res.json(await L.Model.find(q).select("-password").sort({ createdAt: -1 }));
};

exports.updateMember = (level) => async (req, res) => {
  const L = LEVELS[level];
  const set = {};
  if (req.body.name !== undefined) set[L.nameField] = req.body.name;
  if (req.body.isActive !== undefined) set.isActive = req.body.isActive;

  const doc = await L.Model.findOneAndUpdate(
    { _id: req.params.id, division: req.user.division },
    { $set: set },
    { new: true }
  ).select("-password");
  if (!doc) return res.status(404).json({ message: "Not found" });
  res.json(doc);
};

// refuses to delete while it still has children (prevents orphans)
exports.deleteMember = (level) => async (req, res) => {
  const L = LEVELS[level];
  const doc = await L.Model.findOne({ _id: req.params.id, division: req.user.division });
  if (!doc) return res.status(404).json({ message: "Not found" });

  const kids = L.kidsField && doc[L.kidsField];
  if (kids && kids.length)
    return res.status(409).json({ message: "Delete or move the members under this first" });

  await doc.deleteOne();
  await (L.parent || Admin).findByIdAndUpdate(doc[L.parentField], { $pull: { [L.childArr]: doc._id } });
  res.json({ message: "Deleted" });
};

// full tree for the logged-in admin's division
exports.getHierarchy = async (req, res) => {
  const tree = await Admin.findById(req.user._id)
    .select("-password")
    .populate({
      path: "TLM", select: "-password",
      populate: {
        path: "SLM", select: "-password",
        populate: {
          path: "FLM", select: "-password",
          populate: { path: "MR", select: "-password" },
        },
      },
    });
  res.json(tree);
};

// ?mr=&scannerType=&from=&to=&page=&limit=
exports.getLogs = async (req, res) => {
  const { mr, scannerType, from, to } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);

  const q = { division: req.user.division };
  if (mr) q.mr = mr;
  if (scannerType) q.scannerType = scannerType;
  if (from || to) {
    q.scannedAt = {};
    if (from) q.scannedAt.$gte = new Date(from);
    if (to) q.scannedAt.$lte = new Date(to);
  }

  const [logs, total] = await Promise.all([
    ScanLog.find(q).sort({ scannedAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate("mr", "mrId mrName"),
    ScanLog.countDocuments(q),
  ]);
  res.json({ total, page, pages: Math.ceil(total / limit), logs });
};


/* ---------- Excel upload ---------- */
const ORDER = ["tlm", "slm", "flm", "mr"];

exports.downloadTemplate = async (req, res) => {
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=hierarchy-template.xlsx");
  res.send(Buffer.from(await templateBuffer()));
};

/*
  One row = one chain:  TLM -> SLM -> FLM -> MR
  - existing ID  -> updated (name; password only if the cell is filled; moved if parent changed)
  - new ID       -> created (password defaults to the ID)
  - TLM is attached to the logged-in admin; a row may stop at any level (e.g. only TLM + SLM)
*/
exports.uploadHierarchy = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Excel file missing (field name: file)" });

  const rows = await readRows(req.file.buffer);
  if (!rows.length) return res.status(400).json({ message: "Sheet is empty" });

  const { company, division } = req.user;
  const cache = Object.fromEntries(ORDER.map((l) => [l, new Map()]));
  const summary = Object.fromEntries(ORDER.map((l) => [l, { created: 0, updated: 0 }]));
  const errors = [];

  const upsert = async (level, row, parentDoc) => {
    const L = LEVELS[level];
    const key = level.toUpperCase();
    const id = row[`${key}ID`];
    const name = row[`${key}NAME`];
    const pw = row[`${key}PASSWORD`];
    const ParentModel = L.parent || Admin;

    // same ID already handled earlier in this sheet
    const seen = cache[level].get(id);
    if (seen) {
      if (String(seen[L.parentField]) !== String(parentDoc._id))
        throw new Error(`${key} ${id} appears under two different parents in this sheet`);
      return seen;
    }

    let doc = await L.Model.findOne({ company, [L.idField]: id });

    if (doc) {
      if (String(doc.division) !== String(division))
        throw new Error(`${key} ${id} already exists in another division`);

      let changed = false;
      if (name && doc[L.nameField] !== name) { doc[L.nameField] = name; changed = true; }
      if (pw) { doc.password = pw; changed = true; } // hashed by pre-save

      if (String(doc[L.parentField]) !== String(parentDoc._id)) {
        // moved to a new parent: fix both arrays
        await ParentModel.updateOne({ _id: doc[L.parentField] }, { $pull: { [L.childArr]: doc._id } });
        doc[L.parentField] = parentDoc._id;
        changed = true;
      }
      if (changed) { await doc.save(); summary[level].updated++; }
    } else {
      doc = await L.Model.create({
        [L.idField]: id,
        [L.nameField]: name || id,
        password: pw || id, // default password = ID
        company,
        division,
        [L.parentField]: parentDoc._id,
      });
      summary[level].created++;
    }

    await ParentModel.updateOne({ _id: parentDoc._id }, { $addToSet: { [L.childArr]: doc._id } });
    cache[level].set(id, doc);
    return doc;
  };

  for (const row of rows) {
    try {
      let parent = req.user;
      for (let i = 0; i < ORDER.length; i++) {
        const level = ORDER[i];
        if (!row[`${level.toUpperCase()}ID`]) {
          const lowerPresent = ORDER.slice(i + 1).some((l) => row[`${l.toUpperCase()}ID`]);
          if (lowerPresent) throw new Error(`${level.toUpperCase()}ID is empty but a lower level is filled`);
          break;
        }
        parent = await upsert(level, row, parent);
      }
    } catch (e) {
      errors.push({ row: row._row, error: e.message });
    }
  }

  res.json({ success: errors.length === 0, rows: rows.length, summary, errors });
};