import assert from "node:assert/strict";
import { test } from "node:test";
import { aturIstirahat, daftarIstirahat, istirahatDiTengah, jedaSebelum } from "../src/lib/jam-pelajaran";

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
