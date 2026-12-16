import assert from "node:assert/strict";
import { test } from "node:test";
import { mapelPertemuan, pilihanMapelPengganti, singkatMapel } from "../src/lib/mapel-pengganti";

const fikih = { id: "fik", nama: "Fikih" }, mtk = { id: "mtk", nama: "Matematika" }, ipa = { id: "ipa", nama: "IPA" }, btq = { id: "btq", nama: "BTQ" };
const semua = [fikih, mtk, ipa, btq];
const ajar = (...d: [string, { id: string }][]) => d.map(([kelasId, m]) => ({ kelasId, mapelId: m.id }));
const pilih = (jadwalSaya: ReturnType<typeof ajar>) => pilihanMapelPengganti({ mapelJadwal: fikih, kelasId: "7a", jadwalSaya, semua });

test("pengganti mengajarkan mapelnya sendiri, mapel semula tetap bisa dipilih", () => {
  assert.deepEqual(pilih(ajar(["8a", mtk])), { pilihan: [mtk, fikih], awal: "mtk" });
});

test("mapel yang diajar di kelas itu didahulukan", () => {
  const p = pilih(ajar(["8a", mtk], ["7a", ipa], ["8b", mtk]));
  assert.equal(p.awal, "ipa");
  assert.deepEqual(p.pilihan.map((m) => m.id), ["ipa", "mtk", "fik"]);
});

test("guru mapel yang sama tetap pada mapel itu dan tidak tertulis dobel", () => {
  assert.deepEqual(pilih(ajar(["8a", mtk], ["8a", fikih])), { pilihan: [fikih, mtk], awal: "fik" });
  assert.deepEqual(pilih(ajar(["9a", fikih])), { pilihan: [fikih], awal: "fik" });
});

test("tanpa jadwal tetap harus memilih sendiri dari semua mapel", () => {
  assert.deepEqual(pilih([]), { pilihan: semua, awal: null });
});

test("server: pilihan dipakai bila sah, aplikasi lama dipilihkan", () => {
  const p = pilih(ajar(["8a", mtk]));
  assert.equal(mapelPertemuan(p, "fik", "fik"), "fik");
  assert.equal(mapelPertemuan(p, undefined, "fik"), "mtk");
  assert.equal(mapelPertemuan(p, "ipa", "fik"), null);
  assert.equal(mapelPertemuan(pilih([]), undefined, "fik"), "fik");
});

test("nama mapel panjang diringkas", () => {
  assert.equal(singkatMapel("Pendidikan Jasmani, Olahraga, dan Kesehatan"), "PJOK");
  assert.equal(singkatMapel("Bahasa Arab"), "B. Arab");
  assert.equal(singkatMapel("Fikih"), "Fikih");
});
