import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dihitungSejak,
  hitungGuruJamMengajar,
  mingguEfektif,
  semesterDari,
  semesterDariKode,
  semesterSebelumnya,
  targetSemester,
} from "../src/lib/jam-mengajar";

test("semester otomatis", () => {
  assert.deepEqual(semesterDari("2026-12-14"), {
    kode: "2026-1",
    nama: "Ganjil 2026/2027",
    dari: "2026-07-01",
    sampai: "2026-12-31",
  });
  assert.deepEqual(semesterDari("2027-03-01"), {
    kode: "2026-2",
    nama: "Genap 2026/2027",
    dari: "2027-01-01",
    sampai: "2027-06-30",
  });
  assert.equal(semesterDari("2026-06-30").kode, "2025-2");
  assert.equal(semesterDari("2026-07-01").kode, "2026-1");
});

test("semester sebelumnya", () => {
  assert.equal(semesterSebelumnya(semesterDariKode("2026-1")!).kode, "2025-2");
  assert.equal(semesterSebelumnya(semesterDariKode("2026-2")!).kode, "2026-1");
});

test("kode semester sah dan tidak sah", () => {
  assert.equal(semesterDariKode("2026-1")?.nama, "Ganjil 2026/2027");
  assert.equal(semesterDariKode("2026-2")?.nama, "Genap 2026/2027");
  assert.equal(semesterDariKode("2026-3"), null);
  assert.equal(semesterDariKode("semester"), null);
});

test("satu pekan sekolah penuh Sabtu sampai Jumat adalah satu pekan efektif", () => {
  assert.equal(mingguEfektif("2026-11-21", "2026-11-27"), 1);
});

const atur = {
  ganjilMulai: "2026-07-13",
  ganjilSelesai: "2026-12-19",
  genapMulai: "2027-01-04",
  genapSelesai: "2027-06-19",
  kuota: 20,
};

test("semester terkonfigurasi", () => {
  assert.equal(semesterDari("2026-12-25", atur).kode, "2026-1");
  assert.equal(semesterDari("2027-02-01", atur).kode, "2026-2");
  assert.equal(semesterDariKode("2026-1", atur)?.dari, "2026-07-13");
  assert.equal(semesterDariKode("2026-2", atur)?.sampai, "2027-06-19");
});

test("semester sebelumnya mengikuti pengaturan", () => {
  assert.equal(semesterSebelumnya(semesterDariKode("2026-2", atur)!, atur).kode, "2026-1");
  assert.equal(semesterSebelumnya(semesterDariKode("2026-2", atur)!, atur).dari, "2026-07-13");
});

test("target semester memakai kuota terkonfigurasi", () => {
  assert.equal(targetSemester(semesterDariKode("2026-1", atur)!, atur.kuota), 20 * mingguEfektif("2026-07-13", "2026-12-19"));
});

test("hitungan dimulai saat aplikasi mulai dipakai, bukan awal semester", () => {
  const s = semesterDari("2026-12-14");
  assert.equal(dihitungSejak(s, "2026-11-14").dari, "2026-11-14");
  assert.equal(dihitungSejak(s, "2026-11-14").sampai, s.sampai);
  assert.equal(dihitungSejak(s, "2026-03-01"), s);
  assert.equal(dihitungSejak(s, null), s);
  assert.equal(targetSemester(dihitungSejak(semesterDari("2026-03-01"), "2026-11-14")), 0);
});

test("status membedakan jadwal yang kurang dari guru yang belum memenuhi", () => {
  // Dua pekan penuh: Sabtu 21 November sampai Kamis 3 Desember 2026, kuota 4 JP per pekan
  const s = { kode: "2026-1", nama: "Ganjil", dari: "2026-11-21", sampai: "2026-12-31" };
  const guru = { id: "g", nama: "Guru" };
  const jadwal = (jp: number) => [{ guruId: "g", hari: 1, jamMulai: 1, jamSelesai: jp }];
  const temu = (jp: number, ...tanggal: string[]) => tanggal.map((t) => ({ guruId: "g", tanggal: t, jamMulai: 1, jamSelesai: jp, pengganti: false }));
  const hitung = (jp: number, ...tanggal: string[]) => hitungGuruJamMengajar(s, "2026-12-03", guru, jadwal(jp), temu(jp, ...tanggal), 4);

  const penuh = hitung(4, "2026-11-23", "2026-11-30");
  assert.deepEqual([penuh.status, penuh.jpSeharusnya, penuh.terlaksana, penuh.persen], ["memenuhi", 8, 8, 100]);
  assert.equal(hitung(4, "2026-11-23").status, "kurang");
  const sedikit = hitung(2, "2026-11-23", "2026-11-30");
  assert.deepEqual([sedikit.status, sedikit.jpSeharusnya, sedikit.terlaksana, sedikit.persen], ["jadwal", 4, 4, 50]);
  // Tanpa jadwal tetap, hanya menggantikan
  assert.equal(hitungGuruJamMengajar(s, "2026-12-03", guru, [], temu(2, "2026-11-23"), 4).status, "belum");
  // Belum ada satu pekan pun yang bisa dinilai
  assert.equal(hitungGuruJamMengajar(s, "2026-11-20", guru, jadwal(4), [], 4).status, "belum");
});
