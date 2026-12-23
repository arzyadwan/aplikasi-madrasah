import assert from "node:assert/strict";
import { test } from "node:test";
import { bolehKoreksi, hitungKoreksi, namaBeda } from "../src/lib/koreksi";

const kini = [
  { siswaId: "a", nama: "Ani", status: "H" as const },
  { siswaId: "b", nama: "Budi", status: "A" as const },
];

test("hanya siswa yang statusnya berubah yang dikoreksi", () => {
  const h = hitungKoreksi(kini, [{ siswaId: "a", semula: "H", menjadi: "H" }, { siswaId: "b", semula: "A", menjadi: "S" }], " surat sakit ");
  assert.deepEqual(h, { alasan: "surat sakit", perubahan: [{ siswaId: "b", nama: "Budi", dari: "A", menjadi: "S" }] });
});

test("alasan wajib, dan harus ada yang berubah", () => {
  assert.match((hitungKoreksi(kini, [{ siswaId: "b", semula: "A", menjadi: "S" }], "  ") as { galat: string }).galat, /alasan/i);
  assert.match((hitungKoreksi(kini, [{ siswaId: "b", semula: "A", menjadi: "A" }], "x") as { galat: string }).galat, /belum ada/i);
});

test("ditolak bila siswa di luar jurnal, status tidak dikenal, atau data sudah diubah orang lain", () => {
  const galat = (siswaId: string, semula: string, menjadi: string) => (hitungKoreksi(kini, [{ siswaId, semula, menjadi }], "x") as { galat: string }).galat;
  assert.match(galat("z", "H", "S"), /muat ulang/i);
  assert.match(galat("b", "A", "X"), /tidak dikenal/i);
  assert.match(galat("b", "H", "S"), /muat ulang/i);
});

test("hanya operator dan kepala, dan hanya untuk hari yang sudah lewat", () => {
  assert.equal(bolehKoreksi("ADMIN", "2026-12-23", "2026-12-24"), true);
  assert.equal(bolehKoreksi("KEPALA", "2026-12-23", "2026-12-24"), true);
  assert.equal(bolehKoreksi("GURU", "2026-12-23", "2026-12-24"), false);
  assert.equal(bolehKoreksi("ADMIN", "2026-12-24", "2026-12-24"), false);
});

test("nama kembar dibedakan dengan NIS", () => {
  const s = [{ nama: "Nur Wahyuni", nis: "91018" }, { nama: "Nur Wahyuni", nis: null }, { nama: "Arif", nis: "1" }];
  assert.deepEqual(s.map((x) => namaBeda(x, s)), ["Nur Wahyuni (NIS 91018)", "Nur Wahyuni (tanpa NIS)", "Arif"]);
});
