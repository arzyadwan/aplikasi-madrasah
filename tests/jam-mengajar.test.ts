import { test } from "node:test";
import assert from "node:assert/strict";
import {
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
