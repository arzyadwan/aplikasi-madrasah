// Tipe data dari server (lihat src/lib/tipe.ts di aplikasi web)
import type { Istirahat } from "./istirahat";

export type Peran = "ADMIN" | "KEPALA" | "GURU";
export type StatusSiswa = "H" | "S" | "I" | "A";
export type StatusGuru = "HADIR" | "IZIN" | "SAKIT" | "DINAS" | "CUTI";

export const LABEL_STATUS_SISWA: Record<StatusSiswa, string> = { H: "Hadir", S: "Sakit", I: "Izin", A: "Alpa" };
export const LABEL_STATUS_GURU: Record<StatusGuru, string> = { HADIR: "Hadir", IZIN: "Izin", SAKIT: "Sakit", DINAS: "Dinas luar", CUTI: "Cuti" };
export const LABEL_PERAN: Record<Peran, string> = { ADMIN: "Operator / TU", KEPALA: "Kepala Madrasah", GURU: "Guru" };

export type Rekap = { H: number; S: number; I: number; A: number };

export type Pengguna = {
  id: string;
  nama: string;
  username: string;
  peran: Peran;
  kelasWali: { id: string; nama: string }[];
  mengajar: boolean;
};

export type Saya = {
  pengguna: Pengguna;
  /** Belum ada pada server lama */
  profil?: { nip: string | null; mapel: string[] };
  madrasah: { nama: string; lat: number | null; lng: number | null; radiusMeter: number; /** Belum ada pada server lama */ tolakLuarRadius?: boolean };
  zona: string;
  tanggal: string;
  batasSinkronJam: number;
};

export type SiswaRingkas = { id: string; nama: string; nis: string | null; jk: "L" | "P" };

export type PertemuanRingkas = {
  id: string;
  idKlien: string;
  materi: string;
  kd: string | null;
  catatan: string | null;
  namaGuru: string;
  guruId: string;
  pengganti: boolean;
  /** Mapel yang diajarkan; belum ada pada server lama */
  mapel?: { id: string; nama: string };
  diperiksa: boolean;
  absensi: Record<string, { status: StatusSiswa; keterangan: string | null }>;
};

export type ItemJadwal = {
  id: string;
  hari: number;
  jamMulai: number;
  jamSelesai: number;
  waktu: string;
  kelas: { id: string; nama: string };
  mapel: { id: string; nama: string };
  guru: { id: string; nama: string };
  milikSaya: boolean;
  siswa: SiswaRingkas[];
  pertemuan: PertemuanRingkas | null;
  materiLalu?: { tanggal: string; materi: string } | null;
  /** Nomor tatap muka kelas+mapel ini semester ini; belum ada pada server lama */
  tatapMukaKe?: number;
  /** Hanya untuk jadwal guru lain: mapel yang bisa diajarkan saat menggantikan. Belum ada pada server lama */
  pengganti?: {
    pilihan: { id: string; nama: string; materiLalu: { tanggal: string; materi: string } | null; tatapMukaKe: number }[];
    /** null = harus memilih sendiri */
    awal: string | null;
  };
};

export type DataHariIni = { tanggal: string; tanggalTeks: string; penggunaId: string; /** Nama libur; belum ada pada server lama */ libur?: string | null; jadwal: ItemJadwal[] };

export type AbsenSaya = {
  id: string;
  status: StatusGuru;
  waktuMasuk: string;
  jarakMeter: number | null;
  dalamRadius: boolean | null;
  keterangan: string | null;
  adaFoto: boolean;
};

export type ResponsHariIni = {
  data: DataHariIni; absenSaya: AbsenSaya | null;
  /** Belum ada pada server lama */
  istirahat?: Istirahat[];
  /** Sabtu sampai Kamis pekan ini; belum ada pada server lama */
  sepekan?: { tanggal: string; libur: string | null; jadwal: { id: string; waktu: string; kelas: string; mapel: string }[] }[];
};

export type JadwalUmum = {
  id: string;
  jamMulai: number;
  jamSelesai: number;
  waktu: string;
  kelas: { id: string; nama: string };
  mapel: { id: string; nama: string };
  guru: { id: string; nama: string };
  /** Status absen guru jadwal ini hari ini (hanya dari /api/m/pengganti) */
  statusGuru?: StatusGuru | null;
  pertemuan: { id: string; namaGuru: string; pengganti: boolean; mapel?: { id: string; nama: string }; diperiksa: boolean; rekap: Rekap } | null;
};

/** Satu pertemuan yang sudah tercatat, untuk Riwayat dan Detail Pertemuan */
export type Pertemuan = {
  id: string; tanggal: string; jamMulai: number; jamSelesai: number; /** Belum ada pada server lama */ waktu?: string; kelas: string; mapel: string; namaGuru: string; pengganti: boolean; /** Belum ada pada server lama */ menggantikan?: string | null;
  materi: string; kd: string | null; catatan: string | null; rekap: Rekap; tidakHadir: ItemJurnal["tidakHadir"];
  diperiksa: boolean; catatanKepala: string | null;
};

export type ResponsPengganti = { jadwal: JadwalUmum[]; /** Belum ada pada server lama */ istirahat?: Istirahat[] };

export type ResponsWali = {
  kelasWali: { id: string; nama: string }[];
  kelas: { id: string; nama: string };
  tanggal: string;
  jadwal: JadwalUmum[];
  /** Belum ada pada server lama */
  istirahat?: Istirahat[];
  siswa: { id: string; nama: string; nis: string | null }[];
  status: Record<string, Record<string, StatusSiswa>>;
  /** Alasan tidak masuk per siswa; belum ada pada server lama */
  keterangan?: Record<string, string>;
  sepekan?: { tanggal: string; persen: number | null }[];
};

export type KeadaanJadwal = "TERISI" | "LEWAT" | "BERJALAN" | "NANTI";
export type JadwalPapan = JadwalUmum & { keadaan: KeadaanJadwal; keteranganGuru: string | null };

export type PertemuanBuku = Pertemuan & { ke: number };
export type PilihanBuku = { kelasId: string; kelas: string; mapelId: string; mapel: string };
export type ResponsBuku = {
  pilihan: PilihanBuku[]; aktif: PilihanBuku | null; semester: 1 | 2; tahunAjaran: string; pertemuan: PertemuanBuku[];
  /** status sejajar dengan pertemuan; keterangan berkunci nomor tatap muka */
  siswa: { id: string; nama: string; nis: string | null; status: (StatusSiswa | null)[]; keterangan: Record<string, string>; persen: number | null }[];
};

export type ResponsPantauan = {
  tanggal: string;
  /** Nama libur; belum ada pada server lama */
  libur?: string | null;
  guru: { total: number; sudahAbsen: number; hadir: number; luarRadius: number };
  belumAbsen: { id: string; nama: string; berjadwal: boolean; mulaiMengajar?: string | null; sudahMulai?: boolean }[];
  jadwal: { total: number; terisi: number; belumDiperiksa: number; /** Dari semua tanggal; belum ada pada server lama */ belumDiperiksaSemua?: number };
  belumJurnal: (JadwalUmum & { lewat: boolean })[];
  /** Papan kelas x jam; belum ada pada server lama */
  papan?: JadwalPapan[];
  jamKe?: number[];
  /** Belum ada pada server lama */
  istirahat?: Istirahat[];
  jamKini?: number | null;
  luarArea?: { id: string; nama: string; keterangan: string | null }[];
  siswa: { persenHadir: number | null; persenPekanLalu?: number | null };
  perKelas: { id: string; nama: string; jumlahSiswa: number; jadwal: number; terisi: number; rekap: Rekap; tidakHadir: { nama: string; status: string[] }[] }[];
};

export type ItemJurnal = {
  id: string; tanggal: string; jamMulai: number; jamSelesai: number; /** Belum ada pada server lama */ waktu?: string; kelas: string; mapel: string; guru: string; menggantikan: string | null; mapelSemula?: string | null;
  materi: string; kd: string | null; catatan: string | null; rekap: Rekap;
  tidakHadir: { nama: string; status: StatusSiswa; keterangan: string | null }[];
  diperiksa: boolean; diperiksaOleh: string | null; catatanKepala: string | null;
};

export type ItemKehadiranGuru = {
  id: string; nama: string; jadwal: number; jurnal: number; mulaiMengajar?: string | null; sudahMulai?: boolean;
  absen: { id: string; status: StatusGuru; waktuMasuk: string; jarakMeter: number | null; dalamRadius: boolean | null;
    keterangan: string | null; adaFoto: boolean; lat: number | null; lng: number | null } | null;
};

/** "26 hadir, 1 sakit"; yang nol tidak disebut. */
export const teksRekap = (r: Rekap) => (["H", "S", "I", "A"] as const).filter((k) => k === "H" || r[k])
  .map((k) => `${r[k] ?? 0} ${LABEL_STATUS_SISWA[k].toLowerCase()}`).join(", ");

export function hitungHadir(status: StatusSiswa[]): Rekap {
  const jumlah = { H: 0, S: 0, I: 0, A: 0 };
  for (const k of status) jumlah[k]++;
  return jumlah;
}

/** "22 hadir, 1 sakit, 1 izin" */
export const teksHadir = (status: StatusSiswa[]) => teksRekap(hitungHadir(status));
