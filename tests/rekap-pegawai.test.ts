import assert from "node:assert/strict";
import test from "node:test";
import { bacaTempelan, hitungRekapPegawai, jamSeharusnya, kunciNama, tarifBulan, validBulan, type DataRekap, type PegawaiRekap } from "../src/lib/rekap-pegawai";

const pegawai = (p: Partial<PegawaiRekap> & { id: string }): PegawaiRekap => ({
  nama: p.id, kelompok: "GURU", urutan: 0, jabatan: null, tugasTambahan: null, aktif: true, penggunaId: `u-${p.id}`, ...p,
});
const data = (d: Partial<DataRekap>): DataRekap => ({
  bulan: "2026-11", tutup: 31, hariIni: "2026-12-16", mulaiAbsen: "2026-11-01", seharusnya: [], pegawai: [], jadwal: [], pertemuan: [], absensi: [], manual: [],
  tarif: [{ berlakuMulai: "2026-07-01", rupiah: 11000 }], ...d,
});
const kosong = { kehadiran: null, sakit: null, izin: null, alpa: null, dinas: null, cuti: null, wKamar: null, piket: null, pengajaranPondok: null, suratTugas: null, lainLain: null, ket: null };
const satu = (d: Partial<DataRekap>) => hitungRekapPegawai(data(d)).kelompok[0].baris[0];

test("November 2026 punya 26 hari kerja seperti pembagi di Excel", () => {
  assert.equal(hitungRekapPegawai(data({})).hariKerja, 26);
});

test("jam mengganti dihitung terpisah dan honor dari jumlah keduanya", () => {
  const b = satu({
    pegawai: [pegawai({ id: "verna" })],
    jadwal: [{ guruId: "u-verna", hari: 1, jamMulai: 1, jamSelesai: 3 }],
    pertemuan: [
      { guruId: "u-verna", tanggal: "2026-11-02", jamMulai: 1, jamSelesai: 3, pengganti: false },
      { guruId: "u-verna", tanggal: "2026-11-03", jamMulai: 4, jamSelesai: 5, pengganti: true },
      { guruId: "u-verna", tanggal: "2026-12-07", jamMulai: 1, jamSelesai: 3, pengganti: false },
      { guruId: "u-lain", tanggal: "2026-11-02", jamMulai: 1, jamSelesai: 9, pengganti: false },
    ],
  });
  assert.equal(b.jplPekan, 3);
  assert.equal(b.jplSeharusnya, 15); // lima hari Senin
  assert.deepEqual([b.jplTerlaksana, b.jplMengganti, b.jplJumlah], [3, 2, 5]);
  assert.equal(b.gaji, 55000);
});

test("jam mengganti tidak menutup kekurangan jam sendiri", () => {
  const b = satu({
    pegawai: [pegawai({ id: "a" })], jadwal: [{ guruId: "u-a", hari: 1, jamMulai: 1, jamSelesai: 1 }],
    pertemuan: [{ guruId: "u-a", tanggal: "2026-11-03", jamMulai: 1, jamSelesai: 9, pengganti: true }],
  });
  assert.deepEqual([b.jplSeharusnya, b.jplTerlaksana, b.jplMengganti, b.kurang, b.persen], [5, 0, 9, true, 0]);
  assert.equal(b.gaji, 99000);
});

test("tutup tanggal 25 memindahkan jam sesudahnya ke bulan berikutnya tanpa dibayar dua kali", () => {
  const d = {
    tutup: 25, hariIni: "2027-02-01", pegawai: [pegawai({ id: "a" })], jadwal: [{ guruId: "u-a", hari: 4, jamMulai: 1, jamSelesai: 2 }],
    pertemuan: ["2026-11-25", "2026-11-26", "2026-12-24", "2026-12-31"].map((tanggal) => ({ guruId: "u-a", tanggal, jamMulai: 1, jamSelesai: 2, pengganti: false })),
  };
  const gaji = ["2026-11", "2026-12", "2027-01"].map((bulan) => satu({ ...d, bulan }).gaji);
  assert.deepEqual(gaji, [22000, 44000, 22000]);
  const h = hitungRekapPegawai(data({ ...d, bulan: "2026-12" }));
  assert.deepEqual([h.awal, h.akhir, h.sampai, h.hariKerja], ["2026-11-26", "2026-12-25", "2026-12-25", 25]);
  assert.equal(h.kelompok[0].baris[0].jplSeharusnya, 10); // lima hari Kamis
});

const guruSenin = { pegawai: [pegawai({ id: "a" })], jadwal: [{ guruId: "u-a", hari: 1, jamMulai: 1, jamSelesai: 2 }] };
const jam = (bulan: string, jam: number | null, seterusnya = false) => ({ pegawaiId: "a", bulan, jam, seterusnya });

test("jam seharusnya mengikuti jadwal sampai diubah operator", () => {
  const b = satu(guruSenin);
  assert.deepEqual([b.jplJadwal, b.jplSeharusnya, b.diubah], [10, 10, null]);
  const u = satu({ ...guruSenin, seharusnya: [jam("2026-11", 8)] });
  assert.deepEqual([u.jplJadwal, u.jplSeharusnya, u.diubah], [10, 8, "bulan"]);
});

test("perubahan satu bulan tidak terbawa, perubahan seterusnya terbawa sampai diganti", () => {
  const s = [jam("2026-09", 7, true), jam("2026-10", 5), jam("2026-12", null, true)];
  const di = (bulan: string) => jamSeharusnya(s, "a", bulan);
  assert.equal(di("2026-08"), null);
  assert.deepEqual(di("2026-09"), { jam: 7, cara: "seterusnya" });
  assert.deepEqual(di("2026-10"), { jam: 5, cara: "bulan" });
  assert.deepEqual(di("2026-11"), { jam: 7, cara: "seterusnya" });
  assert.equal(di("2026-12"), null);
  assert.equal(di("2027-05"), null);
  assert.equal(jamSeharusnya(s, "lain", "2026-11"), null);
});

test("kembali ke jadwal untuk satu bulan saja walau ada perubahan seterusnya", () => {
  const s = [jam("2026-09", 7, true), jam("2026-11", null)];
  assert.equal(jamSeharusnya(s, "a", "2026-11"), null);
  assert.deepEqual(jamSeharusnya(s, "a", "2026-12"), { jam: 7, cara: "seterusnya" });
});

test("jam seharusnya yang diubah tidak mengubah honor", () => {
  const pertemuan = [{ guruId: "u-a", tanggal: "2026-11-02", jamMulai: 1, jamSelesai: 2, pengganti: false }];
  assert.equal(satu({ ...guruSenin, pertemuan }).gaji, 22000);
  assert.equal(satu({ ...guruSenin, pertemuan, seharusnya: [jam("2026-11", 100)] }).gaji, 22000);
});

test("kehadiran guru dihitung dari jam, pegawai lain dari hari", () => {
  const h = hitungRekapPegawai(data({
    ...guruSenin, pegawai: [pegawai({ id: "a" }), pegawai({ id: "tu", kelompok: "STAF" })],
    pertemuan: ["2026-11-02", "2026-11-09"].map((tanggal) => ({ guruId: "u-a", tanggal, jamMulai: 1, jamSelesai: 2, pengganti: false })),
    absensi: [{ penggunaId: "u-a", tanggal: "2026-11-02", status: "HADIR" }, { penggunaId: "u-tu", tanggal: "2026-11-02", status: "HADIR" }],
  }));
  const [tu, guru] = [h.kelompok[0].baris[0], h.kelompok[1].baris[0]];
  assert.deepEqual([guru.satuan, guru.kehadiran, guru.persen, guru.hariHadir], ["jam", 4, 0.4, 1]);
  assert.deepEqual([tu.satuan, tu.kehadiran, tu.persen], ["hari", 1, 1 / 26]);
});

test("yang hanya menggantikan tidak punya jam seharusnya dan hadirnya tetap dalam hari", () => {
  const b = satu({
    pegawai: [pegawai({ id: "kepala", kelompok: "KEPONDOKAN" })],
    pertemuan: [{ guruId: "u-kepala", tanggal: "2026-11-02", jamMulai: 1, jamSelesai: 4, pengganti: true }],
    absensi: [{ penggunaId: "u-kepala", tanggal: "2026-11-02", status: "HADIR" }],
  });
  assert.deepEqual([b.jplPekan, b.jplSeharusnya, b.jplTerlaksana, b.jplMengganti, b.jplJumlah, b.gaji], [null, null, null, 4, 4, 44000]);
  assert.deepEqual([b.satuan, b.kehadiran, b.kurang], ["hari", 1, false]);
});

test("bulan berjalan menampilkan jam sebulan penuh tetapi menilai sampai kemarin", () => {
  // Rabu 11 November 2026: dua Senin sudah lewat dari lima
  const d = { ...guruSenin, hariIni: "2026-11-11", pertemuan: ["2026-11-02", "2026-11-09"].map((tanggal) => ({ guruId: "u-a", tanggal, jamMulai: 1, jamSelesai: 2, pengganti: false })) };
  const b = satu(d);
  assert.deepEqual([b.jplSeharusnya, b.jplSampaiKini, b.persen, b.kurang], [10, 4, 1, false]);
  assert.deepEqual([satu({ ...d, seharusnya: [jam("2026-11", 5)] }).jplSampaiKini], [2]);
  // Pelajaran hari ini belum disebut kurang
  assert.equal(satu({ ...d, hariIni: "2026-11-16" }).kurang, false);
  assert.equal(satu({ ...d, hariIni: "2026-11-17" }).kurang, true);
});

test("pada hari penutupan semua jam sudah dinilai", () => {
  const h = hitungRekapPegawai(data({ ...guruSenin, bulan: "2026-12", tutup: 21, hariIni: "2026-12-21" }));
  assert.equal(h.berjalan, false);
  assert.equal(h.kelompok[0].baris[0].jplSampaiKini, h.kelompok[0].baris[0].jplSeharusnya);
});

test("ringkasan menghitung guru yang jamnya penuh dan yang kurang", () => {
  const h = hitungRekapPegawai(data({
    pegawai: [pegawai({ id: "a" }), pegawai({ id: "b" }), pegawai({ id: "tu", kelompok: "STAF" })],
    jadwal: [{ guruId: "u-a", hari: 1, jamMulai: 1, jamSelesai: 1 }, { guruId: "u-b", hari: 2, jamMulai: 1, jamSelesai: 1 }],
    pertemuan: ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"].map((tanggal) => ({ guruId: "u-a", tanggal, jamMulai: 1, jamSelesai: 1, pengganti: false })),
  }));
  assert.deepEqual([h.total.guru, h.total.penuh], [2, 1]);
  assert.deepEqual([h.total.jplSeharusnya, h.total.jplTerlaksana, h.total.jplMengganti, h.total.jplJumlah], [9, 5, 0, 5]);
});

test("tarif baru tidak mengubah rekap bulan sebelumnya", () => {
  const tarif = [{ berlakuMulai: "2026-12-01", rupiah: 15000 }, { berlakuMulai: "2026-07-01", rupiah: 11000 }];
  assert.equal(tarifBulan(tarif, "2026-11"), 11000);
  assert.equal(tarifBulan(tarif, "2026-12"), 15000);
  assert.equal(tarifBulan(tarif, "2026-06"), null);
});

test("tanpa tarif gaji kosong, bukan nol", () => {
  const h = hitungRekapPegawai(data({ tarif: [], pegawai: [pegawai({ id: "a" })], jadwal: [{ guruId: "u-a", hari: 1, jamMulai: 1, jamSelesai: 2 }] }));
  assert.equal(h.kelompok[0].baris[0].gaji, null);
  assert.equal(h.total.gaji, null);
});

test("guru hanya alpa pada hari mengajarnya, dan tidak sebelum aplikasi dipakai", () => {
  const dasar = { pegawai: [pegawai({ id: "a" })], jadwal: [{ guruId: "u-a", hari: 1, jamMulai: 1, jamSelesai: 2 }],
    absensi: [{ penggunaId: "u-a", tanggal: "2026-11-02", status: "HADIR" as const }, { penggunaId: "u-a", tanggal: "2026-11-09", status: "CUTI" as const }] };
  const b = satu(dasar);
  assert.deepEqual([b.hariHadir, b.cuti, b.alpa], [1, 1, 3]); // Senin 16, 23, 30
  assert.equal(satu({ ...dasar, mulaiAbsen: "2026-11-20" }).alpa, 2);
});

test("pegawai berakun tanpa jadwal wajib hadir tiap hari kerja dan tidak punya JPL", () => {
  const b = satu({ pegawai: [pegawai({ id: "tu", kelompok: "STAF" })] });
  assert.equal(b.alpa, 26);
  assert.deepEqual([b.jplTerlaksana, b.jplJumlah], [null, null]);
  assert.equal(b.gaji, null);
});

test("bulan berjalan dihitung sampai hari ini dan hari ini belum alpa", () => {
  const h = hitungRekapPegawai(data({ bulan: "2026-12", pegawai: [pegawai({ id: "tu" })] }));
  assert.equal(h.berjalan, true);
  assert.equal(h.sampai, "2026-12-16");
  assert.equal(h.hariKerja, 14);
  assert.equal(h.kelompok[0].baris[0].alpa, 13);
});

test("pegawai tanpa akun memakai isian operator", () => {
  const b = satu({ pegawai: [pegawai({ id: "s", penggunaId: null })], manual: [{ ...kosong, pegawaiId: "s", kehadiran: 13, sakit: 1, piket: 4, ket: "x" }] });
  assert.deepEqual([b.kehadiran, b.sakit, b.izin, b.persen, b.piket, b.ket], [13, 1, null, 0.5, 4, "x"]);
});

test("isian operator tidak menimpa kehadiran pegawai berakun", () => {
  const b = satu({ pegawai: [pegawai({ id: "a" })], manual: [{ ...kosong, pegawaiId: "a", kehadiran: 26, piket: 2 }] });
  assert.equal(b.kehadiran, 0);
  assert.equal(b.piket, 2);
});

test("pegawai nonaktif hanya muncul di bulan yang ada catatannya", () => {
  const p = [pegawai({ id: "a", aktif: false })];
  assert.equal(hitungRekapPegawai(data({ pegawai: p })).total.pegawai, 0);
  assert.equal(hitungRekapPegawai(data({ pegawai: p, pertemuan: [{ guruId: "u-a", tanggal: "2026-11-02", jamMulai: 1, jamSelesai: 2, pengganti: false }] })).total.pegawai, 1);
});

test("kelompok berurutan seperti Excel dan nomor mulai lagi dari 1", () => {
  const h = hitungRekapPegawai(data({ pegawai: [pegawai({ id: "g2", urutan: 2 }), pegawai({ id: "g1", urutan: 1 }), pegawai({ id: "y", kelompok: "YAYASAN" })] }));
  assert.deepEqual(h.kelompok.map((k) => [k.kelompok, ...k.baris.map((b) => `${b.no}${b.id}`)]), [["YAYASAN", "1y"], ["GURU", "1g1", "2g2"]]);
});

test("tempelan dari Excel mengenali kelompok, nomor, dan spasi berlebih", () => {
  const t = "NO.\tNAMA GURU/PEGAWAI\tJABATAN\tTUGAS TAMBAHAN\nYayasan\n1\tDra. Contoh, M.Si.\t\t\n\n\tStaff\t\n2\tBudi  S.Pd \tKTU \t\nGURU\nSiti, S.Pd\tPJOK\tWakamad Sarpras ";
  assert.deepEqual(bacaTempelan(t, "GURU"), [
    { nama: "Dra. Contoh, M.Si.", kelompok: "YAYASAN", jabatan: null, tugasTambahan: null },
    { nama: "Budi S.Pd", kelompok: "STAF", jabatan: "KTU", tugasTambahan: null },
    { nama: "Siti, S.Pd", kelompok: "GURU", jabatan: "PJOK", tugasTambahan: "Wakamad Sarpras" },
  ]);
  assert.equal(kunciNama("Siti , S.Pd."), kunciNama("siti, S.Pd"));
});

test("format bulan diperiksa", () => {
  assert.equal(validBulan("2026-11"), true);
  for (const x of ["2026-13", "2026-1", "", null, "2026-11-01"]) assert.equal(validBulan(x), false);
});
