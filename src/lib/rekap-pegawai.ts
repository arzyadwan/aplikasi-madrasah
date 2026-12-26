import { jamTerhitung, jpPertemuan } from "./jam-mengajar";
import { hariMasuk, type Libur } from "./libur";
import { periodeRekap } from "./periode";
import { hariSekolah, nomorHari, rentangTanggal, tambahHari } from "./waktu";
import type { StatusGuru } from "./tipe";

export const KELOMPOK = ["YAYASAN", "KEPONDOKAN", "STAF", "GURU", "BUMPES"] as const;
export type Kelompok = (typeof KELOMPOK)[number];
/** Tulisan sama dengan rekapan Excel madrasah */
export const LABEL_KELOMPOK: Record<Kelompok, string> = {
  YAYASAN: "Yayasan", KEPONDOKAN: "Kepondokan", STAF: "Staff", GURU: "Guru", BUMPES: "BUMPES",
};

export type PegawaiRekap = {
  id: string; nama: string; kelompok: Kelompok; urutan: number;
  jabatan: string | null; tugasTambahan: string | null; aktif: boolean; penggunaId: string | null;
};
export type ManualRekap = {
  kehadiran: number | null; sakit: number | null; izin: number | null; alpa: number | null; dinas: number | null; cuti: number | null;
  wKamar: number | null; piket: number | null; pengajaranPondok: number | null; suratTugas: number | null; lainLain: number | null;
  ket: string | null;
};
/** Jam seharusnya yang ditetapkan operator, untuk satu bulan atau mulai bulan itu. `jam` null berarti kembali mengikuti jadwal. */
export type UbahSeharusnya = { pegawaiId: string; bulan: string; seterusnya: boolean; jam: number | null };
export type DataRekap = {
  /** "YYYY-MM" */
  bulan: string;
  /** Tanggal terakhir yang masuk hitungan bulan itu */
  tutup: number;
  hariIni: string;
  /** Tanggal absen pertama di aplikasi; hari sebelumnya tidak dihitung alpa */
  mulaiAbsen: string | null;
  pegawai: readonly PegawaiRekap[];
  jadwal: readonly { guruId: string; hari: number; jamMulai: number; jamSelesai: number }[];
  pertemuan: readonly { guruId: string; tanggal: string; jamMulai: number; jamSelesai: number; pengganti: boolean }[];
  absensi: readonly { penggunaId: string; tanggal: string; status: StatusGuru }[];
  manual: readonly (ManualRekap & { pegawaiId: string })[];
  seharusnya: readonly UbahSeharusnya[];
  tarif: readonly { berlakuMulai: string; rupiah: number }[];
  libur?: readonly Libur[];
};

/** null = tidak ada datanya (sel dikosongkan), bukan nol */
export type BarisRekap = PegawaiRekap & {
  no: number;
  jplPekan: number | null;
  /** Jam sebulan penuh menurut jadwalnya, tanpa hari libur */
  jplJadwal: number | null;
  /** Jam sebulan penuh yang berlaku: ketetapan operator, atau jplJadwal */
  jplSeharusnya: number | null;
  /** Bagian jplSeharusnya yang harinya sudah lewat. Sama dengan jplSeharusnya setelah bulan ditutup. */
  jplSampaiKini: number | null;
  diubah: "bulan" | "seterusnya" | null;
  /** Jam pelajarannya sendiri, tanpa jam mengganti */
  jplTerlaksana: number | null;
  jplMengganti: number | null;
  /** Terlaksana + mengganti, dasar honor */
  jplJumlah: number | null;
  /** Jam yang tercatat di dua kelas sekaligus. Sudah dihitung sekali saja di jplJumlah. */
  jplGanda: number;
  /** Jam sendiri masih di bawah yang seharusnya. Jam mengganti tidak menutup kekurangan ini. */
  kurang: boolean;
  gaji: number | null;
  /** Yang punya jam pelajaran dihitung dari jam, yang lain dari hari */
  satuan: "jam" | "hari";
  /** Dalam `satuan` */
  kehadiran: number | null;
  hariHadir: number | null;
  /** 0–1 */
  persen: number | null;
  sakit: number | null; izin: number | null; alpa: number | null; dinas: number | null; cuti: number | null;
  wKamar: number | null; piket: number | null; pengajaranPondok: number | null; suratTugas: number | null; lainLain: number | null;
  ket: string | null;
};

export type HasilRekap = {
  bulan: string;
  awal: string;
  akhir: string;
  /** Hari terakhir yang dihitung */
  sampai: string;
  berjalan: boolean;
  hariKerja: number;
  /** Hari sekolah yang diliburkan pada periode ini */
  hariLibur: number;
  tarif: number | null;
  kelompok: { kelompok: Kelompok; baris: BarisRekap[] }[];
  /** guru = yang punya jam seharusnya; penuh = yang jamnya tidak kurang */
  total: { pegawai: number; guru: number; penuh: number; jplSeharusnya: number; jplSampaiKini: number; jplTerlaksana: number; jplMengganti: number; jplJumlah: number; gaji: number | null };
};

export function validBulan(b: unknown): b is string {
  return typeof b === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(b);
}

export function tarifBulan(tarif: DataRekap["tarif"], bulan: string): number | null {
  const awal = `${bulan}-01`;
  return tarif.filter((t) => t.berlakuMulai <= awal).sort((a, b) => b.berlakuMulai.localeCompare(a.berlakuMulai))[0]?.rupiah ?? null;
}

/** Ketetapan operator yang berlaku pada bulan itu, atau null bila mengikuti jadwal. */
export function jamSeharusnya(daftar: readonly UbahSeharusnya[], pegawaiId: string, bulan: string): { jam: number; cara: "bulan" | "seterusnya" } | null {
  const milik = daftar.filter((x) => x.pegawaiId === pegawaiId);
  const x = milik.find((y) => !y.seterusnya && y.bulan === bulan)
    ?? milik.filter((y) => y.seterusnya && y.bulan <= bulan).sort((a, b) => b.bulan.localeCompare(a.bulan))[0];
  return x?.jam == null ? null : { jam: x.jam, cara: x.seterusnya ? "seterusnya" : "bulan" };
}

export function hitungRekapPegawai(d: DataRekap): HasilRekap {
  const { awal, akhir } = periodeRekap(d.bulan, d.tutup);
  const berjalan = d.hariIni < akhir;
  const sampai = berjalan ? d.hariIni : akhir;
  const masuk = hariMasuk(d.libur ?? []);
  const sebulan = rentangTanggal(awal, akhir).filter(masuk);
  const hariBiasa = awal <= sampai ? rentangTanggal(awal, sampai).filter(hariSekolah) : [];
  const hari = hariBiasa.filter(masuk);
  // Hari ini belum selesai, jadi belum bisa disebut alpa
  const kemarin = tambahHari(d.hariIni, -1);
  const hariAlpa = d.mulaiAbsen ? hari.filter((t) => t >= d.mulaiAbsen! && t <= kemarin) : [];
  // Pelajaran hari ini juga belum bisa disebut kurang, kecuali pada hari penutupan
  const hariLewat = berjalan ? sebulan.filter((t) => t <= kemarin) : sebulan;
  const tarif = tarifBulan(d.tarif, d.bulan);

  // Yang datang saat libur atau mengajar lebih dari jamnya bisa melebihi 100 persen
  const bagi = (n: number | null, dari: number) => (n == null || !dari ? null : Math.min(1, n / dari));

  const hitung = (p: PegawaiRekap, no: number): BarisRekap => {
    const m = d.manual.find((x) => x.pegawaiId === p.id);
    const jadwal = p.penggunaId ? d.jadwal.filter((j) => j.guruId === p.penggunaId) : [];
    const temu = p.penggunaId ? d.pertemuan.filter((t) => t.guruId === p.penggunaId && t.tanggal >= awal && t.tanggal <= akhir) : [];
    const jp = (x: readonly { jamMulai: number; jamSelesai: number }[]) => x.reduce((n, t) => n + jpPertemuan(t.jamMulai, t.jamSelesai), 0);
    const jam = jamTerhitung(temu);
    const sendiri = jam.total - jam.pengganti;
    const ubah = p.penggunaId ? jamSeharusnya(d.seharusnya, p.id, d.bulan) : null;
    const mengajar = jadwal.length > 0 || sendiri > 0 || ubah != null;
    const menurutJadwal = (daftar: readonly string[]) => daftar.reduce((n, t) => n + jp(jadwal.filter((j) => j.hari === nomorHari(t))), 0);
    const penuh = menurutJadwal(sebulan), lewat = menurutJadwal(hariLewat);
    const seharusnya = ubah?.jam ?? penuh;
    const bagian = penuh ? lewat / penuh : sebulan.length ? hariLewat.length / sebulan.length : 0;
    const sampaiKini = !ubah ? lewat : berjalan ? Math.round(seharusnya * bagian) : seharusnya;
    const jumlah = mengajar || temu.length ? jam.total : null;

    let hadir = { hariHadir: m?.kehadiran ?? null, sakit: m?.sakit ?? null, izin: m?.izin ?? null, alpa: m?.alpa ?? null, dinas: m?.dinas ?? null, cuti: m?.cuti ?? null };
    if (p.penggunaId) {
      const absen = d.absensi.filter((a) => a.penggunaId === p.penggunaId && a.tanggal >= awal && a.tanggal <= akhir);
      const n = (s: StatusGuru) => absen.filter((a) => a.status === s).length;
      const tercatat = new Set(absen.map((a) => a.tanggal));
      // Guru hanya wajib datang pada hari mengajarnya; pegawai tanpa jadwal setiap hari kerja
      const wajib = jadwal.length ? hariAlpa.filter((t) => jadwal.some((j) => j.hari === nomorHari(t))) : hariAlpa;
      hadir = { hariHadir: n("HADIR"), sakit: n("SAKIT"), izin: n("IZIN"), dinas: n("DINAS"), cuti: n("CUTI"), alpa: wajib.filter((t) => !tercatat.has(t)).length };
    }

    return {
      ...p, no,
      jplPekan: mengajar ? jp(jadwal) : null,
      jplJadwal: mengajar ? penuh : null,
      jplSeharusnya: mengajar ? seharusnya : null,
      jplSampaiKini: mengajar ? sampaiKini : null,
      diubah: ubah?.cara ?? null,
      jplTerlaksana: mengajar ? sendiri : null,
      jplMengganti: jumlah == null ? null : jam.pengganti,
      jplJumlah: jumlah,
      jplGanda: jam.ganda,
      kurang: mengajar && sendiri < sampaiKini,
      gaji: jumlah == null || tarif == null ? null : jumlah * tarif,
      ...hadir,
      satuan: mengajar ? "jam" : "hari",
      kehadiran: mengajar ? sendiri : hadir.hariHadir,
      persen: mengajar ? bagi(sendiri, sampaiKini) : bagi(hadir.hariHadir, hari.length),
      wKamar: m?.wKamar ?? null, piket: m?.piket ?? null, pengajaranPondok: m?.pengajaranPondok ?? null,
      suratTugas: m?.suratTugas ?? null, lainLain: m?.lainLain ?? null, ket: m?.ket ?? null,
    };
  };

  // Pegawai yang sudah nonaktif tetap muncul di bulan ketika ia masih punya catatan
  const tampil = d.pegawai.filter((p) => p.aktif
    || d.manual.some((m) => m.pegawaiId === p.id)
    || (p.penggunaId != null && d.pertemuan.some((t) => t.guruId === p.penggunaId && t.tanggal >= awal && t.tanggal <= akhir)));
  const kelompok = KELOMPOK.map((k) => ({
    kelompok: k,
    baris: tampil.filter((p) => p.kelompok === k)
      .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
      .map((p, i) => hitung(p, i + 1)),
  })).filter((k) => k.baris.length);

  const semua = kelompok.flatMap((k) => k.baris);
  const jumlah = (f: (b: BarisRekap) => number | null) => semua.reduce((n, b) => n + (f(b) ?? 0), 0);
  const guru = semua.filter((b) => b.jplSeharusnya);
  return {
    bulan: d.bulan, awal, akhir, sampai, berjalan, hariKerja: hari.length, hariLibur: hariBiasa.length - hari.length, tarif, kelompok,
    total: {
      pegawai: semua.length, guru: guru.length, penuh: guru.filter((b) => !b.kurang).length,
      jplSeharusnya: jumlah((b) => b.jplSeharusnya), jplSampaiKini: jumlah((b) => b.jplSampaiKini),
      jplTerlaksana: jumlah((b) => b.jplTerlaksana), jplMengganti: jumlah((b) => b.jplMengganti), jplJumlah: jumlah((b) => b.jplJumlah),
      gaji: tarif == null ? null : jumlah((b) => b.gaji),
    },
  };
}

export type BarisTempel = { nama: string; kelompok: Kelompok; jabatan: string | null; tugasTambahan: string | null };

const rapikan = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
/** Untuk mencocokkan nama: tanpa gelar di belakang koma, titik, dan huruf besar */
export const kunciNama = (s: string) => rapikan(s).toLowerCase().replace(/[.'’]/g, "").replace(/\s*,\s*/g, ",");

/** Baca baris yang disalin dari kolom Nama, Jabatan, Tugas tambahan di Excel. Baris nama kelompok mengganti kelompok. */
export function bacaTempelan(teks: string, kelompokAwal: Kelompok): BarisTempel[] {
  const judul = new Map<string, Kelompok>(KELOMPOK.map((k) => [LABEL_KELOMPOK[k].toLowerCase(), k]));
  judul.set("staf", "STAF");
  let kelompok = kelompokAwal;
  const hasil: BarisTempel[] = [];
  for (const baris of teks.split(/\r?\n/)) {
    let sel = baris.split("\t").map(rapikan);
    // Kolom NO. ikut tersalin
    if (sel.length > 1 && (/^\d+\.?$/.test(sel[0]) || (!sel[0] && sel[1]))) sel = sel.slice(1);
    const nama = sel[0];
    // Baris kosong, kepala tabel, atau baris nomor kolom "(1)" yang ikut tersalin
    if (!nama || /^(no\.?|nama guru\/pegawai|\(\d+\)|total)$/i.test(nama)) continue;
    const k = judul.get(nama.toLowerCase());
    if (k && !sel[1]) { kelompok = k; continue; }
    hasil.push({ nama, kelompok, jabatan: sel[1] || null, tugasTambahan: sel[2] || null });
  }
  return hasil;
}
