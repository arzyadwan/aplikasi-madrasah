import test from "node:test";
import assert from "node:assert/strict";
import { gabungPegawai } from "../src/lib/daftar-pegawai";

const akun = (id: string, nama: string, aktif = true) => ({ id, nama, username: id, peran: "GURU" as const, nip: null, noHp: null, aktif });
const peg = (id: string, nama: string, penggunaId: string | null, aktif = true) => ({ id, nama, kelompok: "GURU", urutan: 0, jabatan: null, tugasTambahan: null, aktif, penggunaId });
test("gabungPegawai menggabungkan dan mengurutkan orang", () => {
  const hasil = gabungPegawai([akun("a", "Akun"), akun("mati", "Mati", false)], [peg("p", "Pegawai", "a"), peg("sendiri", "Sendiri", null)]);
  assert.deepEqual(hasil.map((x) => [x.kunci, x.nama]), [["a", "Pegawai"], ["sendiri", "Sendiri"], ["mati", "Mati"]]);
  assert.equal(hasil[0].akun?.id, "a");
  assert.equal(hasil.find((x) => x.kunci === "mati")?.pegawai, null);
});
