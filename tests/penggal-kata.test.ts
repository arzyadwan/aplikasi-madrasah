import assert from "node:assert/strict";
import { test } from "node:test";
import { penggalKata } from "../src/lib/penggal-kata";

const lihat = (teks: string) => penggalKata(teks).replaceAll("\u00ad", "-");

test("kata panjang dipenggal per suku kata, tidak di tengah ng, ny, sy, dan kh", () => {
  assert.equal(lihat("Matematika"), "Ma-te-ma-tika");
  assert.equal(lihat("Pengetahuan"), "Pe-nge-ta-huan");
  assert.equal(lihat("Pendidikan"), "Pen-di-di-kan");
  assert.equal(lihat("Kebudayaan"), "Ke-bu-da-yaan");
  assert.equal(lihat("Informatika"), "Infor-ma-tika");
  assert.equal(lihat("pengganti"), "peng-ganti");
  assert.equal(lihat("Syahputra"), "Syah-putra");
  assert.equal(lihat("Muhammad"), "Mu-ham-mad");
});

test("kata pendek, angka, dan tanda baca tidak diubah", () => {
  for (const teks of ["Fikih", "Tahfidz Al-Qur'an", "Baca Tulis", "Sedang belajar", "lanjut 10.30", ""]) assert.equal(penggalKata(teks), teks);
  assert.equal(lihat("Ilmu Pengetahuan Alam, 2 jam"), "Ilmu Pe-nge-ta-huan Alam, 2 jam");
});

test("tidak menyisakan satu huruf di awal atau akhir baris", () => {
  for (const kata of ["Olahraga", "Informatika", "Indonesia", "Kesehatan", "Kurniawan", "Nurhaliza", "Ramadhan"]) {
    for (const potong of lihat(kata).split("-")) assert.ok(potong.length > 1, `${kata}: ${lihat(kata)}`);
  }
});
