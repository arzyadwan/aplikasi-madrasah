import { test } from "node:test";
import assert from "node:assert/strict";
import { dicatatOperator, idCatatanOperator, periksaCatatan } from "../src/lib/catat-absen";

const ISI = { status: "SAKIT", keterangan: " Demam ", tanggal: "2026-12-16", hariIni: "2026-12-16" };

test("operator bisa mencatat izin, sakit, dinas luar, dan cuti", () => {
  for (const status of ["IZIN", "SAKIT", "DINAS", "CUTI"]) {
    assert.deepEqual(periksaCatatan({ ...ISI, status }), { boleh: true, status, keterangan: "Demam" });
  }
});

test("operator tidak bisa mencatat hadir: hadir wajib lokasi dan foto dari orangnya", () => {
  assert.equal(periksaCatatan({ ...ISI, status: "HADIR" }).boleh, false);
  assert.equal(periksaCatatan({ ...ISI, status: "" }).boleh, false);
});

test("catatan tanpa keterangan ditolak", () => {
  assert.equal(periksaCatatan({ ...ISI, keterangan: "   " }).boleh, false);
});

test("tanggal yang belum tiba atau tidak sah ditolak", () => {
  assert.equal(periksaCatatan({ ...ISI, tanggal: "2026-12-17" }).boleh, false);
  assert.equal(periksaCatatan({ ...ISI, tanggal: "16-12-2026" }).boleh, false);
  assert.equal(periksaCatatan({ ...ISI, tanggal: "2026-12-14" }).boleh, true);
});

test("catatan operator bisa dibedakan dari absen yang dikirim orangnya sendiri", () => {
  assert.equal(dicatatOperator(idCatatanOperator("acak-123")), true);
  assert.equal(dicatatOperator("7c9e6679-7425-40de-944b-e07fc1f90ae7"), false);
});
