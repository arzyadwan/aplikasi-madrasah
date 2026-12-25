import assert from "node:assert/strict";
import { test } from "node:test";
import { aturIstirahat, daftarIstirahat, istirahatDiTengah, jedaSebelum } from "../src/lib/jam-pelajaran";
import { istirahatPelajaran, istirahatSekarang, selipkanIstirahat } from "../mobile/src/lib/istirahat";

const jam = [
  { mulai: "07:30", selesai: "08:10" },
  { mulai: "08:10", selesai: "08:50" },
  { mulai: "09:10", selesai: "09:50" },
  { mulai: "10:10", selesai: "10:50" },
];

test("menambah istirahat menggeser jam sesudahnya dan menjaga istirahat lain", () => {
  const h = aturIstirahat(jam, 1, 15)!;
  assert.deepEqual(h.map((j) => j.mulai), ["07:30", "08:25", "09:25", "10:25"]);
  assert.deepEqual([1, 2, 3].map((i) => jedaSebelum(h, i)), [15, 20, 20]);
});

test("mengubah dan menghapus istirahat", () => {
  assert.deepEqual(aturIstirahat(jam, 2, 30)!.map((j) => j.selesai), ["08:10", "08:50", "10:00", "11:00"]);
  const h = aturIstirahat(jam, 2, 0)!;
  assert.equal(jedaSebelum(h, 2), 0);
  assert.deepEqual(h[3], { mulai: "09:50", selesai: "10:30" });
});

test("istirahat yang tidak sah atau melewati tengah malam ditolak", () => {
  assert.equal(aturIstirahat(jam, 0, 10), null);
  assert.equal(aturIstirahat(jam, 1, -5), null);
  assert.equal(aturIstirahat(jam, 1, 1.5), null);
  assert.equal(aturIstirahat([{ mulai: "22:00", selesai: "22:40" }, { mulai: "22:40", selesai: "23:20" }], 1, 60), null);
  assert.equal(aturIstirahat([{ mulai: "07:30", selesai: "" }, { mulai: "08:10", selesai: "08:50" }], 1, 10), null);
});

const bernomor = jam.map((j, i) => ({ jamKe: i + 1, ...j }));

test("istirahat dibaca dari jeda di antara jam pelajaran", () => {
  assert.deepEqual(daftarIstirahat(bernomor), [{ setelah: 2, mulai: "08:50", selesai: "09:10" }, { setelah: 3, mulai: "09:50", selesai: "10:10" }]);
  assert.deepEqual(daftarIstirahat(bernomor.slice(0, 2)), []);
  assert.deepEqual(daftarIstirahat([]), []);
});

test("istirahat hanya disebut bila jatuh di tengah pelajaran, berapa pun lamanya", () => {
  const semua = daftarIstirahat(bernomor), setelah = (a: number, b: number) => istirahatDiTengah(semua, a, b).map((r) => r.setelah);
  assert.deepEqual(setelah(1, 1), []);
  assert.deepEqual(setelah(1, 2), []); // istirahatnya baru sesudah pelajaran
  assert.deepEqual(setelah(3, 3), []); // diapit dua istirahat, tidak melewatinya
  assert.deepEqual(setelah(2, 3), [2]);
  assert.deepEqual(setelah(1, 4), [2, 3]);
});

const HARI_INI = [{ setelah: 3, mulai: "09:30", selesai: "09:45" }, { setelah: 6, mulai: "11:45", selesai: "12:30" }];

test("HP: istirahat disebut pada pelajaran yang melewatinya saja", () => {
  const isi = (waktu: string) => istirahatPelajaran(waktu, HARI_INI).map((r) => r.mulai);
  assert.deepEqual(isi("08:10–10:25"), ["09:30"]);
  assert.deepEqual(isi("07:30–09:30"), []);
  assert.deepEqual(isi("09:45–10:25"), []);
  assert.deepEqual(isi("08:50–13:10"), ["09:30", "11:45"]);
  assert.deepEqual(isi(""), []);
  assert.deepEqual(istirahatPelajaran("08:10–10:25", undefined), []); // server lama
});

test("HP: istirahat diselipkan di antara pelajaran, tidak di ujung hari dan tidak dobel", () => {
  const urut = (...waktu: string[]) => selipkanIstirahat(waktu.map((w) => ({ waktu: w })), HARI_INI).map((x) => ("istirahat" in x ? "ist " + x.istirahat.mulai : x.pelajaran.waktu));
  assert.deepEqual(urut("07:30–09:30", "09:45–11:45", "12:30–13:50"), ["07:30–09:30", "ist 09:30", "09:45–11:45", "ist 11:45", "12:30–13:50"]);
  assert.deepEqual(urut("08:10–10:25", "12:30–13:10"), ["08:10–10:25", "ist 11:45", "12:30–13:10"]);
  assert.deepEqual(urut("07:30–08:10", "13:10–13:50"), ["07:30–08:10", "ist 09:30", "ist 11:45", "13:10–13:50"]);
  assert.deepEqual(urut("09:45–11:45"), ["09:45–11:45"]);
  assert.deepEqual(urut(), []);
  assert.deepEqual(selipkanIstirahat([{ waktu: "07:30–08:10" }, { waktu: "13:10–13:50" }], undefined).length, 2);
});

test("HP: sedang istirahat dihitung dari mulai sampai tepat sebelum selesai", () => {
  assert.equal(istirahatSekarang(HARI_INI, "09:29"), null);
  assert.equal(istirahatSekarang(HARI_INI, "09:30")?.selesai, "09:45");
  assert.equal(istirahatSekarang(HARI_INI, "09:45"), null);
  assert.equal(istirahatSekarang(undefined, "09:30"), null);
});
