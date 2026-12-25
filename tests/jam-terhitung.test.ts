import assert from "node:assert/strict";
import { test } from "node:test";
import { hitungGuruJamMengajar, jamTerhitung, type PertemuanJam } from "../src/lib/jam-mengajar";
import { hitungRekapPegawai } from "../src/lib/rekap-pegawai";

const p = (tanggal: string, jamMulai: number, jamSelesai: number, pengganti = false): PertemuanJam => ({ guruId: "g", tanggal, jamMulai, jamSelesai, pengganti });
const rekap = (pertemuan: PertemuanJam[]) => hitungRekapPegawai({
  bulan: "2026-11", hariIni: "2026-12-16", mulaiAbsen: null, jadwal: [], absensi: [], manual: [], pertemuan,
  pegawai: [{ id: "p", nama: "G", kelompok: "GURU", urutan: 0, jabatan: null, tugasTambahan: null, aktif: true, penggunaId: "g" }],
  tarif: [{ berlakuMulai: "2026-07-01", rupiah: 11000 }],
}).kelompok[0].baris[0];

test("jam biasa dihitung apa adanya, untuk pelajaran 1, 2, dan 3 jam", () => {
  assert.deepEqual(jamTerhitung([p("2026-11-02", 1, 1), p("2026-11-02", 2, 3), p("2026-11-02", 4, 6, true)]), { total: 6, pengganti: 3, ganda: 0 });
});

test("dua kelas pada jam yang sama dihitung sekali, jam miliknya sendiri didahulukan", () => {
  assert.deepEqual(jamTerhitung([p("2026-11-02", 2, 4, true), p("2026-11-02", 3, 3)]), { total: 3, pengganti: 2, ganda: 1 });
  assert.deepEqual(jamTerhitung([p("2026-11-02", 1, 2, true), p("2026-11-02", 1, 2, true)]), { total: 2, pengganti: 2, ganda: 2 });
});

test("jam yang sama pada hari lain tetap dihitung", () => {
  assert.deepEqual(jamTerhitung([p("2026-11-02", 1, 2), p("2026-11-09", 1, 2)]), { total: 4, pengganti: 0, ganda: 0 });
});

test("honor tidak dibayar dua kali untuk jam yang bertumpuk", () => {
  const b = rekap([p("2026-11-02", 1, 3), p("2026-11-02", 2, 4, true)]);
  assert.deepEqual([b.jplTerlaksana, b.jplPengganti, b.jplGanda, b.gaji], [4, 1, 2, 44000]);
});

test("jam per semester memakai hitungan yang sama", () => {
  const h = hitungGuruJamMengajar({ kode: "2026-1", nama: "", dari: "2026-07-01", sampai: "2026-12-31" }, "2026-11-30", { id: "g", nama: "G" }, [], [p("2026-11-02", 1, 3), p("2026-11-02", 2, 4, true)]);
  assert.deepEqual([h.terlaksana, h.jpPengganti], [4, 1]);
});
