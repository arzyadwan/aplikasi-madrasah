import assert from "node:assert/strict";
import test from "node:test";
import { hitungStatus, keadaanJadwal, persenHadir, rentangBulan, semesterDari, siswaTidakHadir } from "../src/lib/buku";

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

test("rentang bulan berakhir di awal bulan berikutnya", () => {
  assert.deepEqual(rentangBulan("2026-09"), ["2026-09-01", "2026-10-01"]);
  assert.deepEqual(rentangBulan("2026-12"), ["2026-12-01", "2027-01-01"]);
});

test("rekap pertemuan dan daftar siswa tidak hadir", () => {
  const a = (nama: string, status: string, keterangan: string | null = null) => ({ status, keterangan, siswa: { nama } });
  const absensi = [a("Wulan", "S", "demam"), a("Budi", "H"), a("Ayu", "A")];
  assert.deepEqual(hitungStatus(absensi.map((x) => x.status)), { H: 1, S: 1, I: 0, A: 1 });
  assert.deepEqual(siswaTidakHadir(absensi), [{ nama: "Ayu", status: "A", keterangan: null }, { nama: "Wulan", status: "S", keterangan: "demam" }]);
});
