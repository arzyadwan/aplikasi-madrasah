import assert from "node:assert/strict";
import test from "node:test";
import { anggotaRekap } from "../src/lib/anggota-rekap";

const siswa = [
  { id: "tetap", nama: "Budi", kelasId: "7a", aktif: true },
  { id: "pindah", nama: "Citra", kelasId: "8a", aktif: true },
  { id: "keluar", nama: "Dedi", kelasId: "7a", aktif: false },
  { id: "baru", nama: "Ani", kelasId: "7a", aktif: true },
];
const id = (x: { id: string }[]) => x.map((s) => s.id);

test("periode yang sudah lewat hanya memuat siswa yang tercatat di kelas itu", () => {
  const h = anggotaRekap(siswa, "7a", new Set(["tetap", "pindah", "keluar"]), false);
  assert.deepEqual(id(h.anggota), ["tetap", "pindah", "keluar"]);
});

test("periode berjalan juga memuat siswa yang baru masuk", () => {
  const h = anggotaRekap(siswa, "7a", new Set(["tetap", "pindah"]), true);
  assert.deepEqual(id(h.anggota), ["baru", "tetap", "pindah"]);
});

test("siswa yang sudah pindah atau nonaktif ditandai", () => {
  const h = anggotaRekap(siswa, "7a", new Set(["tetap", "pindah", "keluar"]), true);
  assert.deepEqual(id(h.bukanAnggotaLagi), ["pindah", "keluar"]);
});

test("tanpa catatan sama sekali memakai daftar siswa sekarang", () => {
  assert.deepEqual(id(anggotaRekap(siswa, "7a", new Set(), false).anggota), ["baru", "tetap"]);
});
