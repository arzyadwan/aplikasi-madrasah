import assert from "node:assert/strict";
import test from "node:test";
import { keadaanJadwal, persenHadir, semesterDari } from "../src/lib/buku";

test("keadaan jadwal mengikuti jam acuan", () => {
  assert.equal(keadaanJadwal(true, "07:30", "08:50", "07:00"), "TERISI");
  assert.equal(keadaanJadwal(false, "07:30", "08:50", "07:29"), "NANTI");
  assert.equal(keadaanJadwal(false, "07:30", "08:50", "07:30"), "BERJALAN");
  assert.equal(keadaanJadwal(false, "07:30", "08:50", "08:50"), "LEWAT");
  assert.equal(keadaanJadwal(false, "07:30", "08:50", "99:99"), "LEWAT");
  assert.equal(keadaanJadwal(false, undefined, undefined, "99:99"), "NANTI");
});

test("semester berganti pada bulan Juli dan Januari", () => {
  assert.deepEqual(semesterDari("2026-12-16"), { ke: 1, tahunAjaran: "2026/2027", mulai: "2026-07-01", akhir: "2026-12-31" });
  assert.deepEqual(semesterDari("2027-01-02"), { ke: 2, tahunAjaran: "2026/2027", mulai: "2027-01-01", akhir: "2027-06-30" });
});

test("persen hadir mengabaikan tatap muka yang tidak tercatat", () => {
  assert.equal(persenHadir(["H", "H", "A", undefined]), 67);
  assert.equal(persenHadir([undefined]), null);
  assert.equal(persenHadir([]), null);
});
