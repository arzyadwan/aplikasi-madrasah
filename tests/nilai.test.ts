import assert from "node:assert/strict";
import { test } from "node:test";
import { hitungNilai, nilaiDariTeks } from "../mobile/src/lib/nilai";

test("nilai kosong dilewati, nilai nol tetap dihitung", () => {
  assert.equal(hitungNilai({ T1: 80, UH1: 86 }).harian, 84.5);
  assert.equal(hitungNilai({ T1: 80, UH1: 86 }).rapor, null);
  assert.equal(hitungNilai({ T1: 80, T3: 0, UH1: 86, NU: 90 }).tugas, 40);
  assert.equal(hitungNilai({ T1: 0, UH1: 0, NU: 0 }).rapor, 0);
  assert.equal(nilaiDariTeks(""), null);
  assert.equal(nilaiDariTeks("80,25"), 80.25);
  assert.throws(() => nilaiDariTeks("101"));
});

test("nilai rapor tepat setengah dibulatkan ke atas", () => {
  assert.equal(hitungNilai({ T1: 0.17, UH1: 43.89, NU: 0.77 }).rapor, 12);
  assert.equal(hitungNilai({ T1: 80, UH1: 86, NU: 90 }).rapor, 88);
});
