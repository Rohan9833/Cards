const ExcelJS = require("exceljs");

// "TLM ID", "tlm_id", "TlmId" -> "TLMID"
const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

// first sheet -> array of { TLMID, TLMNAME, ..., _row }
exports.readRows = async (buffer) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  const headers = [];
  ws.getRow(1).eachCell((cell, col) => { headers[col] = norm(cell.text); });

  const rows = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const obj = { _row: n };
    let any = false;
    headers.forEach((h, col) => {
      if (!h) return;
      const v = (row.getCell(col).text || "").trim();
      obj[h] = v;
      if (v) any = true;
    });
    if (any) rows.push(obj);
  });
  return rows;
};

exports.templateBuffer = async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Hierarchy");
  const cols = [];
  for (const l of ["TLM", "SLM", "FLM", "MR"]) cols.push(`${l}ID`, `${l}NAME`, `${l}PASSWORD`);
  ws.addRow(cols).font = { bold: true };
  ws.addRow(["T001", "Tlm One", "", "S001", "Slm One", "", "F001", "Flm One", "", "M001", "Mr One", ""]);
  ws.columns.forEach((c) => (c.width = 14));
  return wb.xlsx.writeBuffer();
};