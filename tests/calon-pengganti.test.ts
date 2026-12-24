import assert from "node:assert/strict";
import { test } from "node:test";
import { hitungCalon, nomorWa, pesanPengganti, teksJam, type BahanCalon } from "../src/lib/calon-pengganti";

const MAPEL = [{ id: "ing", nama: "Bahasa Inggris" }, { id: "ind", nama: "Bahasa Indonesia" }, { id: "mtk", nama: "Matematika" }, { id: "fkh", nama: "Fikih" }];
const orang = (id: string, absen: "HADIR" | "SAKIT" | "IZIN" | "DINAS" | "CUTI" | null = "HADIR") => ({ id, nama: id, absen });

/** Kelas 8A, Bahasa Inggris milik "arif" yang sakit. */
function bahan(jamMulai: number, jamSelesai: number, ubah: Partial<BahanCalon> = {}): BahanCalon {
  return {
    sasaran: { kelasId: "8a", mapelId: "ing", guruId: "arif", jamMulai, jamSelesai },
    guru: [orang("arif", "SAKIT"), orang("fajar"), orang("tima")],
    sibuk: [], jadwalPekan: [{ guruId: "fajar", kelasId: "8a", mapelId: "ind" }, { guruId: "tima", kelasId: "9b", mapelId: "mtk" }],
    kaliGanti: new Map(), mapel: MAPEL, ...ubah,
  };
}
const nama = (b: BahanCalon) => hitungCalon(b).bisa.map((c) => c.id);

test("guru yang tidak masuk dan guru aslinya tidak pernah ditawarkan", () => {
  const b = bahan(5, 6, { guru: [orang("arif", "HADIR"), orang("a", "SAKIT"), orang("b", "IZIN"), orang("c", "DINAS"), orang("d", "CUTI"), orang("fajar")] });
  assert.deepEqual(nama(b), ["fajar"]);
});

test("pelajaran 1 jam: hanya jam itu yang harus kosong", () => {
  const sibuk = [{ guruId: "fajar", jamMulai: 1, jamSelesai: 4 }, { guruId: "tima", jamMulai: 5, jamSelesai: 5 }];
  assert.deepEqual(nama(bahan(5, 5, { sibuk })), ["fajar"]);
  assert.deepEqual(hitungCalon(bahan(5, 5, { sibuk })).sebagian, []);
});

test("pelajaran 2 jam yang bersebelahan tidak dianggap bertumpuk", () => {
  assert.deepEqual(nama(bahan(5, 6, { sibuk: [{ guruId: "fajar", jamMulai: 3, jamSelesai: 4 }, { guruId: "fajar", jamMulai: 7, jamSelesai: 7 }] })), ["fajar", "tima"]);
});

test("pelajaran 3 jam: bertumpuk di awal, tengah, atau akhir berarti tidak bisa", () => {
  for (const [jamMulai, jamSelesai, kosong] of [[1, 2, [3, 4]], [3, 3, [2, 4]], [4, 6, [2, 3]]] as const) {
    const h = hitungCalon(bahan(2, 4, { sibuk: [{ guruId: "fajar", jamMulai, jamSelesai }] }));
    assert.deepEqual(h.bisa.map((c) => c.id), ["tima"]);
    assert.deepEqual(h.sebagian, [{ id: "fajar", nama: "fajar", jamKosong: [...kosong] }]);
  }
});

test("sibuk di semua jam, termasuk lewat dua pelajaran pendek: tidak muncul sama sekali", () => {
  const h = hitungCalon(bahan(2, 4, { sibuk: [{ guruId: "fajar", jamMulai: 1, jamSelesai: 2 }, { guruId: "fajar", jamMulai: 3, jamSelesai: 4 }] }));
  assert.deepEqual([h.bisa.map((c) => c.id), h.sebagian], [["tima"], []]);
});

test("urutan: sudah datang, biasa di kelas itu, jarang menggantikan, lalu nama", () => {
  const b = bahan(5, 6, {
    guru: [orang("arif", "SAKIT"), orang("belum", null), orang("sering"), orang("jarangB"), orang("jarangA"), orang("fajar")],
    jadwalPekan: [{ guruId: "fajar", kelasId: "8a", mapelId: "ind" }, { guruId: "belum", kelasId: "8a", mapelId: "mtk" }],
    kaliGanti: new Map([["sering", 3], ["fajar", 5]]),
  });
  const h = hitungCalon(b).bisa;
  assert.deepEqual(h.map((c) => c.id), ["fajar", "jarangA", "jarangB", "sering", "belum"]);
  assert.deepEqual(h.map((c) => c.belumDatang), [false, false, false, false, true]);
  assert.deepEqual([h[0].biasa, h[0].kali, h[1].biasa], [true, 5, false]);
});

test("pengganti mengajar mapelnya sendiri; tanpa jadwal tetap mapelnya dipilih nanti", () => {
  const h = hitungCalon(bahan(5, 6, { guru: [orang("arif", "SAKIT"), orang("fajar"), orang("kepala")] })).bisa;
  assert.deepEqual(h.map((c) => c.mapel), ["Bahasa Indonesia", null]);
});

test("nomor WhatsApp", () => {
  assert.equal(nomorWa("0812-3456 7890"), "6281234567890");
  assert.equal(nomorWa("+62 812 3456 7890"), "6281234567890");
  assert.equal(nomorWa("81234567890"), "6281234567890");
  for (const x of [null, "", "belum ada", "0812"]) assert.equal(nomorWa(x), null);
});

test("teks jam dan pesan", () => {
  assert.deepEqual([teksJam(5, 5), teksJam(2, 4)], ["jam 5", "jam 2–4"]);
  const dasar = { nama: "Fajar", guru: "Arif", kelas: "VIII A", jamMulai: 2, jamSelesai: 4, waktu: "08.10–10.25" };
  assert.match(pesanPengganti({ ...dasar, mapel: "Bahasa Indonesia" }), /Fajar\. Mohon menggantikan Arif di kelas VIII A, jam 2–4 \(08\.10–10\.25\), dengan mapel Bahasa Indonesia\./);
  assert.doesNotMatch(pesanPengganti({ ...dasar, mapel: null }), /mapel/);
});
