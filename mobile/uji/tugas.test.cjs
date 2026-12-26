const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function muat(nama, modul = {}) {
  const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, "../src/lib", nama), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const api = {};
  new Function("require", "exports", js.outputText)((k) => modul[k], api);
  return api;
}
const { keadaanPelajaran, keadaanPengganti } = muat("tugas.ts", { "./waktu": muat("waktu.ts") });

const pagi = { id: "a", waktu: "07:30–08:50", terisi: false };

test("pelajaran dibuka 10 menit sebelum mulai dan terlewat begitu jamnya habis", () => {
  assert.equal(keadaanPelajaran(pagi, "07:19"), "nanti");
  assert.equal(keadaanPelajaran(pagi, "07:20"), "kini");
  assert.equal(keadaanPelajaran(pagi, "08:49"), "kini");
  assert.equal(keadaanPelajaran(pagi, "08:50"), "lewat");
  assert.equal(keadaanPelajaran({ ...pagi, terisi: true }, "08:50"), "isi");
  assert.equal(keadaanPelajaran(pagi, "07:40", true), "libur");
});

test("pengganti: berhalangan selalu tampil, belum datang hanya setelah jamnya mulai", () => {
  const j = (statusGuru, pertemuan = null) => ({ waktu: "10:25–11:45", statusGuru, pertemuan });
  assert.equal(keadaanPengganti(j("SAKIT"), "07:00"), "nanti");
  assert.equal(keadaanPengganti(j("SAKIT"), "10:15"), "kini");
  assert.equal(keadaanPengganti(j(null), "10:20"), null);
  assert.equal(keadaanPengganti(j(null), "10:25"), "kini");
  assert.equal(keadaanPengganti(j(null), "11:45"), "lewat");
  assert.equal(keadaanPengganti(j("HADIR"), "10:30"), null);
  assert.equal(keadaanPengganti(j("SAKIT", {}), "10:30"), null);
});
