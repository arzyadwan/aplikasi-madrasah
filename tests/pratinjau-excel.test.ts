import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { pratinjau } from "../src/lib/pratinjau-excel";

function buku(baris: ExcelJS.CellValue[][], total = false) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rekap", { views: [{ state: "frozen", ySplit: 2 }] });
  ws.addRow(["Kop"]);
  ws.addRow(["No", "Nama", "Persen", "Tanggal"]);
  for (const b of baris) { const r = ws.addRow(b); r.getCell(2).alignment = { horizontal: "left" }; r.getCell(3).numFmt = "0%"; }
  if (total) ws.addRow([null, "TOTAL", { formula: "AVERAGE(C3:C3)", result: 0.5 }]);
  ws.addRow([]);
  ws.addRow(["Catatan di bawah tabel"]);
  return wb;
}

test("pratinjau memuat baris data tanpa kop, total, dan catatan", () => {
  const isi: ExcelJS.CellValue[] = [1, "Siti", 0.875, new Date("2026-12-14T00:00:00Z")];
  const [l] = pratinjau(buku([isi], true));
  assert.equal(l.jumlah, 1);
  assert.deepEqual(l.kolom.map((k) => k.judul), ["No", "Nama", "Persen", "Tanggal"]);
  assert.deepEqual(l.kolom.map((k) => k.kiri), [false, true, false, false]);
  assert.deepEqual(l.baris[0].slice(0, 3), ["1", "Siti", "88%"]);
  assert.match(l.baris[0][3], /14 Des 2026/);
});

test("pratinjau dibatasi tetapi jumlah barisnya tetap lengkap", () => {
  const [l] = pratinjau(buku(Array.from({ length: 20 }, (_, i) => [i + 1, `Siswa ${i}`, 1, null])), 5);
  assert.equal(l.baris.length, 5);
  assert.equal(l.jumlah, 20);
  assert.deepEqual(pratinjau(buku([]))[0].baris, []);
});
