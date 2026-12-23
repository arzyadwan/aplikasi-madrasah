import assert from "node:assert/strict";
import { test } from "node:test";
import { hariTidakHadir, pekanSekolah, ringkasPerHari } from "../src/lib/detail";

test("pekan sekolah mulai Sabtu, enam hari, tanpa Jumat, dan kosong di luar rentang", () => {
  const p = pekanSekolah("2026-12-01", "2026-12-10"); // Selasa sampai Kamis pekan berikutnya
  assert.equal(p.length, 2);
  assert.deepEqual(p[0], [null, null, null, "2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.deepEqual(p[1][0], "2026-12-05");
  assert.deepEqual(p[1][5], "2026-12-10");
});

test("status satu hari mengikuti laporan Excel: alpa, sakit, izin, lalu hadir", () => {
  const h = ringkasPerHari([
    { tanggal: "2026-12-01", status: "H" }, { tanggal: "2026-12-01", status: "S" }, { tanggal: "2026-12-01", status: "A" },
    { tanggal: "2026-12-02", status: "I" }, { tanggal: "2026-12-02", status: "H" },
  ]);
  assert.equal(h.get("2026-12-01"), "A");
  assert.equal(h.get("2026-12-02"), "I");
  assert.equal(h.get("2026-12-03"), undefined);
});

test("hari tidak hadir digabung per tanggal dan status, terbaru di atas", () => {
  const c = (tanggal: string, status: "H" | "S" | "A", pelajaran: string, keterangan: string | null = null) => ({ tanggal, status, keterangan, pertemuanId: pelajaran, pelajaran });
  const h = hariTidakHadir([c("2026-12-01", "S", "IPA", "demam"), c("2026-12-01", "S", "IPS", "demam"), c("2026-12-01", "H", "PJOK"), c("2026-12-05", "A", "Fikih")]);
  assert.deepEqual(h.map((x) => [x.tanggal, x.status, x.pelajaran.map((p) => p.nama), x.keterangan]), [
    ["2026-12-05", "A", ["Fikih"], ""], ["2026-12-01", "S", ["IPA", "IPS"], "demam"],
  ]);
});
