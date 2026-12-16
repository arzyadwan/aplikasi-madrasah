import assert from "node:assert/strict";
import test from "node:test";
import { jamAcuan } from "../src/lib/waktu";

const kini = new Date("2026-12-14T00:30:00+08:00");

test("jamAcuan memakai jam lokal pada hari yang sama", () => {
  assert.equal(jamAcuan("2026-12-14", kini), "00:30");
});

test("jamAcuan menandai tanggal lampau", () => {
  assert.equal(jamAcuan("2026-12-13", kini), "99:99");
});

test("jamAcuan menandai tanggal masa depan", () => {
  assert.equal(jamAcuan("2026-12-15", kini), "00:00");
});

test("jamAcuan mengikuti batas tengah malam WITA", () => {
  assert.equal(jamAcuan("2026-12-14", new Date("2026-12-13T16:30:00Z")), "00:30");
});
