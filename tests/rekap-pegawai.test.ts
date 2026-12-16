import assert from "node:assert/strict";
import test from "node:test";
import { bacaTempelan, hitungRekapPegawai, kunciNama, tarifBulan, validBulan, type DataRekap, type PegawaiRekap } from "../src/lib/rekap-pegawai";

const pegawai = (p: Partial<PegawaiRekap> & { id: string }): PegawaiRekap => ({
  nama: p.id, kelompok: "GURU", urutan: 0, jabatan: null, tugasTambahan: null, aktif: true, penggunaId: `u-${p.id}`, ...p,
});
const data = (d: Partial<DataRekap>): DataRekap => ({
  bulan: "2026-11", hariIni: "2026-12-16", mulaiAbsen: "2026-11-01", pegawai: [], jadwal: [], pertemuan: [], absensi: [], manual: [],
  tarif: [{ berlakuMulai: "2026-07-01", rupiah: 11000 }], ...d,
});
const kosong = { kehadiran: null, sakit: null, izin: null, alpa: null, dinas: null, cuti: null, wKamar: null, piket: null, pengajaranPondok: null, suratTugas: null, lainLain: null, ket: null };
const satu = (d: Partial<DataRekap>) => hitungRekapPegawai(data(d)).kelompok[0].baris[0];

test("November 2026 punya 26 hari kerja seperti pembagi di Excel", () => {
  assert.equal(hitungRekapPegawai(data({})).hariKerja, 26);
});

test("JPL terlaksana sudah termasuk pengganti dan gaji tidak dihitung dobel", () => {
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
  assert.equal(b.jplTerlaksana, 5);
  assert.equal(b.jplPengganti, 2);
  assert.equal(b.gaji, 55000);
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
  assert.deepEqual([b.kehadiran, b.cuti, b.alpa], [1, 1, 3]); // Senin 16, 23, 30
  assert.equal(b.persen, 1 / 26);
  assert.equal(satu({ ...dasar, mulaiAbsen: "2026-11-20" }).alpa, 2);
});

test("pegawai berakun tanpa jadwal wajib hadir tiap hari kerja dan tidak punya JPL", () => {
  const b = satu({ pegawai: [pegawai({ id: "tu", kelompok: "STAF" })] });
  assert.equal(b.alpa, 26);
  assert.equal(b.jplTerlaksana, null);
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
