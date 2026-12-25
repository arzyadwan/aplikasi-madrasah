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
const { istirahatPelajaran, istirahatSekarang, selipkanIstirahat } = muat("istirahat.ts", { "./waktu": muat("waktu.ts") });

const HARI_INI = [{ setelah: 3, mulai: "09:30", selesai: "09:45" }, { setelah: 6, mulai: "11:45", selesai: "12:30" }];

test("istirahat disebut pada pelajaran yang melewatinya saja", () => {
  const isi = (waktu) => istirahatPelajaran(waktu, HARI_INI).map((r) => r.mulai);
  assert.deepEqual(isi("08:10–10:25"), ["09:30"]);
  assert.deepEqual(isi("07:30–09:30"), []);
  assert.deepEqual(isi("09:45–10:25"), []);
  assert.deepEqual(isi("08:50–13:10"), ["09:30", "11:45"]);
  assert.deepEqual(isi(""), []);
  assert.deepEqual(istirahatPelajaran("08:10–10:25", undefined), []); // server lama
});

test("istirahat diselipkan di antara pelajaran, tidak di ujung hari dan tidak dobel", () => {
  const urut = (...waktu) => selipkanIstirahat(waktu.map((w) => ({ waktu: w })), HARI_INI).map((x) => ("istirahat" in x ? "ist " + x.istirahat.mulai : x.pelajaran.waktu));
  assert.deepEqual(urut("07:30–09:30", "09:45–11:45", "12:30–13:50"), ["07:30–09:30", "ist 09:30", "09:45–11:45", "ist 11:45", "12:30–13:50"]);
  assert.deepEqual(urut("08:10–10:25", "12:30–13:10"), ["08:10–10:25", "ist 11:45", "12:30–13:10"]);
  assert.deepEqual(urut("07:30–08:10", "13:10–13:50"), ["07:30–08:10", "ist 09:30", "ist 11:45", "13:10–13:50"]);
  assert.deepEqual(urut("09:45–11:45"), ["09:45–11:45"]);
  assert.deepEqual(urut(), []);
  assert.deepEqual(selipkanIstirahat([{ waktu: "07:30–08:10" }, { waktu: "13:10–13:50" }], undefined).length, 2);
});

test("sedang istirahat dihitung dari mulai sampai tepat sebelum selesai", () => {
  assert.equal(istirahatSekarang(HARI_INI, "09:29"), null);
  assert.equal(istirahatSekarang(HARI_INI, "09:30")?.selesai, "09:45");
  assert.equal(istirahatSekarang(HARI_INI, "09:45"), null);
  assert.equal(istirahatSekarang(undefined, "09:30"), null);
});
