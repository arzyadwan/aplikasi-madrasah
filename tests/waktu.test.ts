import assert from "node:assert/strict";
import test from "node:test";
import { formatRentang, jamAcuan, pekanSekolah } from "../src/lib/waktu";

const kini = new Date("2026-12-14T00:30:00+08:00");

test("jamAcuan memakai jam lokal pada hari yang sama", () => {
  assert.equal(jamAcuan("2026-12-14", kini), "00:30");
});

test("jamAcuan menandai tanggal lampau", () => {
  assert.equal(jamAcuan("2026-12-13", kini), "99:99");
});

test("jamAcuan menandai tanggal masa depan", () => {
  assert.equal(jamAcuan("2026-12-15", kini), "00:00");
});

test("jamAcuan mengikuti batas tengah malam WITA", () => {
  assert.equal(jamAcuan("2026-12-14", new Date("2026-12-13T16:30:00Z")), "00:30");
});

test("pekan sekolah: Sabtu sampai Kamis, dan Jumat sudah melihat pekan depan", () => {
  const pekan = ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"];
  assert.deepEqual(pekanSekolah("2026-12-19"), pekan);
  assert.deepEqual(pekanSekolah("2026-12-24"), pekan);
  assert.equal(pekanSekolah("2026-12-25")[0], "2026-12-26");
});

test("rentang tanggal menyebut tahun awal hanya bila berbeda", () => {
  assert.equal(formatRentang("2026-11-26", "2026-12-25"), "26 November sampai 25 Desember 2026");
  assert.equal(formatRentang("2026-12-26", "2027-01-25"), "26 Desember 2026 sampai 25 Januari 2027");
});
