import assert from "node:assert/strict";
import test from "node:test";
import { cekLibur, hariMasuk, kiraLibur, liburPada, masukBerikutnya, type Libur } from "../src/lib/libur";
import { hitungGuruJamMengajar, mingguEfektif, semesterDari } from "../src/lib/jam-mengajar";
import { hitungRekapPegawai, type DataRekap } from "../src/lib/rekap-pegawai";

const rapat: Libur = { id: "r", nama: "Rapat kerja", dari: "2026-12-12", sampai: "2026-12-12" };
const semester: Libur = { id: "s", nama: "Libur semester", dari: "2026-12-26", sampai: "2027-01-07" };
const libur = [rapat, semester];

test("libur mencakup tanggal mulai dan selesai", () => {
  assert.equal(liburPada(libur, "2026-12-26")?.id, "s");
  assert.equal(liburPada(libur, "2027-01-07")?.id, "s");
  assert.equal(liburPada(libur, "2026-12-25"), undefined);
  assert.equal(liburPada(libur, "2027-01-08"), undefined);
});

test("hari masuk bukan Jumat dan bukan libur", () => {
  const masuk = hariMasuk(libur);
  assert.equal(masuk("2026-12-11"), false); // Jumat
  assert.equal(masuk("2026-12-12"), false);
  assert.equal(masuk("2026-12-13"), true);
});

test("hari masuk berikutnya melewati libur dan Jumat", () => {
  assert.equal(masukBerikutnya(libur, "2026-12-12"), "2026-12-13");
  assert.equal(masukBerikutnya(libur, "2026-12-24"), "2027-01-09"); // 25 dan 8 adalah Jumat
});

test("perkiraan dampak memisahkan Jumat dan hari yang sudah lewat", () => {
  assert.deepEqual(kiraLibur("2026-12-26", "2027-01-07", "2026-12-24"), { hari: 12, jumat: 1, lewat: 0 });
  assert.deepEqual(kiraLibur("2026-12-15", "2026-12-20", "2026-12-24"), { hari: 5, jumat: 1, lewat: 5 });
});

test("isian libur ditolak bila terbalik, terlalu panjang, tidak nyata, atau bertabrakan", () => {
  const isi = { nama: "Uji", dari: "2026-12-15", sampai: "2026-12-16" };
  assert.equal(cekLibur(isi, libur), null);
  assert.match(cekLibur({ ...isi, sampai: "2026-12-14" }, libur)!, /sesudah tanggal mulai/);
  assert.match(cekLibur({ ...isi, sampai: "2027-12-14" }, libur)!, /paling lama/);
  assert.match(cekLibur({ ...isi, dari: "2026-02-31" }, libur)!, /tanggal/i);
  assert.match(cekLibur({ ...isi, dari: "2026-12-10" }, libur)!, /Rapat kerja/);
  assert.match(cekLibur({ ...isi, nama: " " }, libur)!, /nama/i);
});

test("libur mengurangi pekan efektif dan jam mengajar seharusnya", () => {
  assert.equal(mingguEfektif("2026-12-12", "2026-12-17"), 1);
  assert.equal(mingguEfektif("2026-12-12", "2026-12-17", hariMasuk(libur)), 0);
  const s = { ...semesterDari("2026-12-12"), dari: "2026-12-05" };
  const jadwal = [{ guruId: "g", hari: 6, jamMulai: 1, jamSelesai: 3 }];
  const hitung = (masuk?: (t: string) => boolean) => hitungGuruJamMengajar(s, "2026-12-13", { id: "g", nama: "G" }, jadwal, [], 24, masuk).jpSeharusnya;
  assert.equal(hitung(), 6);
  assert.equal(hitung(hariMasuk(libur)), 3);
});

const data = (d: Partial<DataRekap>): DataRekap => ({
  bulan: "2026-12", hariIni: "2026-12-16", mulaiAbsen: "2026-12-01", jadwal: [], pertemuan: [], absensi: [], manual: [], tarif: [{ berlakuMulai: "2026-07-01", rupiah: 11000 }],
  pegawai: [{ id: "tu", nama: "TU", kelompok: "STAF", urutan: 0, jabatan: null, tugasTambahan: null, aktif: true, penggunaId: "u" }], ...d,
});
const baris = (d: Partial<DataRekap>) => { const h = hitungRekapPegawai(data(d)); return { h, b: h.kelompok[0].baris[0] }; };

test("libur tidak menjadi hari kerja atau alpa di rekap honor", () => {
  const tanpa = baris({}), dengan = baris({ libur });
  assert.equal(dengan.h.hariKerja, tanpa.h.hariKerja - 1);
  assert.equal(dengan.h.hariLibur, 1);
  assert.equal(dengan.b.alpa, tanpa.b.alpa! - 1);
});

test("pegawai yang datang saat libur tetap tercatat hadir tanpa melebihi 100 persen", () => {
  const hari = ["01", "02", "03", "05", "06", "07", "08", "09", "10", "12", "13", "14", "15", "16"];
  const { b } = baris({ libur, absensi: hari.map((t) => ({ penggunaId: "u", tanggal: `2026-12-${t}`, status: "HADIR" as const })) });
  assert.equal(b.kehadiran, 14);
  assert.equal(b.persen, 1);
});

test("jam yang terlanjur diajar saat libur tetap dibayar", () => {
  const { b } = baris({ libur, jadwal: [{ guruId: "u", hari: 6, jamMulai: 1, jamSelesai: 2 }], pertemuan: [{ guruId: "u", tanggal: "2026-12-12", jamMulai: 1, jamSelesai: 2, pengganti: false }] });
  assert.equal(b.jplTerlaksana, 2);
  assert.equal(b.gaji, 22000);
  assert.equal(b.jplSeharusnya, 2); // hanya Sabtu 5 Desember
});
