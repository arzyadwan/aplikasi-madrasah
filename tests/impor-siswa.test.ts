import assert from "node:assert/strict";
import { test } from "node:test";
import { cocokkanSiswa, kolomTempelan, nisKembar, type BarisSiswa } from "../src/lib/impor-siswa";

const b = (nama: string, x: Partial<BarisSiswa> = {}): BarisSiswa => ({ nis: null, nisn: null, nama, jk: "L", kelasId: "7a", ...x });

test("NIS yang sama selalu orang yang sama walau namanya dibetulkan", () => {
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Ahmd", { nis: "10" }) }], [b("Ahmad", { nis: "10" })]), ["1"]);
});

test("mengimpor dua kali daftar tanpa NIS tidak membuat siswa dobel", () => {
  const ada = [{ id: "1", ...b("Ahmad Fauzi") }, { id: "2", ...b("Siti Aminah", { jk: "P" }) }];
  assert.deepEqual(cocokkanSiswa(ada, [b("ahmad  fauzi"), b("Siti Aminah", { jk: "P" }), b("Zaki")]), ["1", "2", null]);
});

test("dua siswa bernama sama di satu kelas tetap dua orang", () => {
  assert.deepEqual(cocokkanSiswa([], [b("Yusuf Maulana"), b("Yusuf Maulana")]), [null, null]);
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Yusuf Maulana") }], [b("Yusuf Maulana"), b("Yusuf Maulana")]), ["1", null]);
});

test("nama sama di kelas lain atau dengan NIS berbeda bukan orang yang sama", () => {
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Ahmad") }], [b("Ahmad", { kelasId: "8a" })]), [null]);
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Ahmad", { nis: "10" }) }], [b("Ahmad", { nis: "11" })]), [null]);
});

test("NIS yang baru diisi menempel ke siswa yang sudah ada, dan pemilik NIS didahulukan", () => {
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Ahmad") }], [b("Ahmad", { nis: "10" })]), ["1"]);
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Ahmad") }, { id: "2", ...b("Ahmad", { nis: "10" }) }], [b("Ahmad"), b("Ahmad", { nis: "10" })]), ["1", "2"]);
});

test("pindah kelas dikenali lewat NISN", () => {
  assert.deepEqual(cocokkanSiswa([{ id: "1", ...b("Ahmad", { nisn: "99" }) }], [b("Ahmad", { nisn: "99", kelasId: "8a" })]), ["1"]);
});

test("NIS yang ditempel dua kali dilaporkan", () => {
  assert.deepEqual(nisKembar([b("A", { nis: "1" }), b("B", { nis: "2" }), b("C", { nis: "1" })]), ["1"]);
});

test("kolom NIS yang kosong tidak menggeser kolom lain", () => {
  assert.deepEqual(kolomTempelan("NIS\tNISN\tNama\tL/P\tKelas\r\n\t\tAhmad Fauzi\tL\tVII A\r\n\r\n12\t\tSiti\tP\t\n"), [
    ["NIS", "NISN", "Nama", "L/P", "Kelas"], ["", "", "Ahmad Fauzi", "L", "VII A"], ["12", "", "Siti", "P"],
  ]);
  assert.deepEqual(kolomTempelan(";;Ahmad;L;VII A"), [["", "", "Ahmad", "L", "VII A"]]);
});
