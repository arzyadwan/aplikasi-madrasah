import assert from "node:assert/strict";
import { test } from "node:test";
import { kodeMapel } from "../src/lib/mapel-pengganti";

const STANDAR = ["Al-Qur'an Hadis", "Akidah Akhlak", "Fikih", "Sejarah Kebudayaan Islam", "Bahasa Arab", "Pendidikan Pancasila", "Bahasa Indonesia", "Matematika",
  "Ilmu Pengetahuan Alam", "Ilmu Pengetahuan Sosial", "Bahasa Inggris", "Pendidikan Jasmani, Olahraga, dan Kesehatan", "Informatika", "Seni Budaya", "Prakarya",
  "Muatan Lokal", "Baca Tulis Al-Qur'an", "Tahfidz Al-Qur'an", "Bimbingan Konseling"];

test("19 mapel madrasah punya 19 singkatan berbeda", () => {
  const kode = STANDAR.map(kodeMapel);
  assert.equal(new Set(kode).size, STANDAR.length, kode.join(", "));
  assert.deepEqual([kodeMapel("Bahasa Indonesia"), kodeMapel("Bahasa Inggris"), kodeMapel("Bahasa Arab")], ["B.Ind", "B.Ing", "B.Arab"]);
});

test("mapel di luar daftar: kata pendek utuh, selain itu inisial, dan tidak meniru singkatan yang sudah ada", () => {
  assert.equal(kodeMapel("Nahwu"), "Nahwu");
  assert.equal(kodeMapel("Ilmu Falak dan Hisab"), "IFH");
  assert.notEqual(kodeMapel("Ilmu Praktik Agama"), kodeMapel("Ilmu Pengetahuan Alam"));
});
