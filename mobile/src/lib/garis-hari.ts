/** Menyusun satu hari guru menjadi garis: pelajaran, istirahat, jam kosong, dan kelas yang belum ada gurunya. */
import { istirahatPelajaran, type Istirahat } from "./istirahat";
import { keadaanPengganti } from "./tugas";
import { rentangWaktu } from "./waktu";

export type Rentang = { mulai: string; selesai: string };
type Berwaktu = { waktu: string };

export type BarisHari<J, K> = Rentang & (
  | { jenis: "pelajaran"; pelajaran: J }
  | { jenis: "tanpa-guru"; kelas: K[] }
  | { jenis: "istirahat" | "kosong" | "selesai" });

const menit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3));
const lama = (r: Rentang) => menit(r.selesai) - menit(r.mulai);
const urutMulai = (a: Rentang, b: Rentang) => a.mulai.localeCompare(b.mulai);

export function rentang({ waktu }: Berwaktu): Rentang {
  const [mulai = "", selesai = ""] = rentangWaktu(waktu);
  return { mulai, selesai };
}

/** Kelas yang jamnya bertumpuk menempati satu tempat di garis. */
function kumpulkan<K extends Berwaktu>(kelas: K[]) {
  const hasil: (Rentang & { jenis: "tanpa-guru"; kelas: K[] })[] = [];
  for (const k of [...kelas].sort((a, b) => urutMulai(rentang(a), rentang(b)))) {
    const r = rentang(k), akhir = hasil.at(-1);
    if (!akhir || r.mulai >= akhir.selesai) hasil.push({ jenis: "tanpa-guru", ...r, kelas: [k] });
    else {
      akhir.kelas.push(k);
      if (r.selesai > akhir.selesai) akhir.selesai = r.selesai;
    }
  }
  return hasil;
}

export function susunHari<J extends Berwaktu, K extends Berwaktu>(jadwal: J[], istirahat: Istirahat[] = [], tanpaGuru: K[] = []): BarisHari<J, K>[] {
  const isi: BarisHari<J, K>[] = [...jadwal.map((pelajaran) => ({ jenis: "pelajaran" as const, ...rentang(pelajaran), pelajaran })), ...kumpulkan(tanpaGuru)].sort(urutMulai);
  const awal = isi.find((b) => b.mulai)?.mulai ?? "", ujung = isi.reduce((a, b) => (b.selesai > a ? b.selesai : a), "");
  // Istirahat di tengah satu pelajaran digambar di dalam kartunya sendiri
  const jeda = istirahat.filter((r) => awal && awal < r.mulai && r.selesai < ujung && !isi.some((b) => b.mulai < r.mulai && r.selesai < b.selesai))
    .map(({ mulai, selesai }) => ({ jenis: "istirahat" as const, mulai, selesai }));

  const hasil: BarisHari<J, K>[] = [];
  let akhir = "";
  for (const b of [...isi, ...jeda].sort(urutMulai)) {
    if (akhir && b.mulai > akhir) hasil.push({ jenis: "kosong", mulai: akhir, selesai: b.mulai });
    hasil.push(b);
    if (b.selesai > akhir) akhir = b.selesai;
  }
  if (akhir && hasil.at(-1)?.jenis === "pelajaran") hasil.push({ jenis: "selesai", mulai: akhir, selesai: akhir });
  return hasil;
}

/** Urutan "Absen datang" di garis hari, menurut jam datangnya. */
export function letakDatang(baris: Rentang[], jam: string): number {
  const i = baris.findIndex((b) => b.mulai >= jam);
  return i < 0 ? baris.length : i;
}

/** Guru yang belum absen datang baru dianggap tidak ada setelah selama ini, supaya kartu merah tidak muncul tiap bel berbunyi. */
const TOLERANSI_DATANG = 10;
/** Kelas yang gurunya sudah memberi kabar tampil sejak selama ini sebelum mulai. */
const SEBELUM_MULAI = 60;

/** Kelas tanpa guru yang seluruh jamnya jatuh di jam kosong guru ini. */
export function tanpaGuruSaatKosong<K extends Berwaktu & { statusGuru?: string | null; pertemuan: unknown }>(kelas: K[], jadwalSaya: Berwaktu[], kini: string): K[] {
  const saya = jadwalSaya.map(rentang);
  return kelas.filter((k) => {
    const keadaan = keadaanPengganti(k, kini);
    if (keadaan !== "kini" && keadaan !== "nanti") return false;
    const r = rentang(k), sejakMulai = menit(kini) - menit(r.mulai);
    if (sejakMulai < (k.statusGuru ? -SEBELUM_MULAI : TOLERANSI_DATANG)) return false;
    return !saya.some((s) => s.mulai < r.selesai && r.mulai < s.selesai);
  });
}

/** Satu pelajaran, dipotong di tiap istirahat yang dilewatinya. */
export function potongPelajaran(waktu: string, istirahat: Istirahat[] = []): (Rentang & { istirahat?: boolean })[] {
  const { mulai, selesai } = rentang({ waktu });
  if (!mulai || !selesai) return [];
  const hasil: (Rentang & { istirahat?: boolean })[] = [];
  let awal = mulai;
  for (const r of istirahatPelajaran(waktu, istirahat)) {
    hasil.push({ mulai: awal, selesai: r.mulai }, { mulai: r.mulai, selesai: r.selesai, istirahat: true });
    awal = r.selesai;
  }
  return [...hasil, { mulai: awal, selesai }];
}

/** Menit mengajar, tanpa istirahat di tengahnya. */
export function lamaMengajar(waktu: string, istirahat: Istirahat[] = []): number {
  return potongPelajaran(waktu, istirahat).reduce((n, b) => n + (b.istirahat ? 0 : lama(b)), 0);
}

/** Tinggi kartu mengikuti lama pelajaran. Kartu yang sudah diisi lebih pendek karena tinggal dibaca. */
export function tinggiKartu(lamaMenit: number, ringkas = false): number {
  return ringkas ? Math.max(60, Math.round(40 + lamaMenit * 0.5)) : Math.max(78, Math.round(54 + lamaMenit * 0.6));
}

/** Bagian sebuah rentang yang sudah lewat, 0 sampai 1. */
export function bagianLewat(r: Rentang, kini: string): number {
  if (kini < r.mulai) return 0;
  if (kini >= r.selesai) return 1;
  return (menit(kini) - menit(r.mulai)) / lama(r);
}

export type Batang = { kiri: number; lebar: number };

/** Gambar kecil jam mengajar tiap hari, dalam persen. Semua hari memakai skala yang sama supaya bisa dibandingkan. */
export function gambarPekan(pekan: { tanggal: string; libur: string | null; jadwal: Berwaktu[] }[], istirahat: Istirahat[] = []): { tanggal: string; dasar: Batang[]; isi: Batang[] }[] {
  const semua = pekan.flatMap((h) => h.jadwal.map(rentang)).filter((r) => r.mulai);
  const awal = semua.reduce((a, r) => (r.mulai < a ? r.mulai : a), "99:99");
  const akhir = [...semua.map((r) => r.selesai), ...istirahat.map((r) => r.mulai)].reduce((a, jam) => (jam > a ? jam : a), "");
  const batang = (waktu: string): Batang[] => potongPelajaran(waktu, istirahat).filter((b) => !b.istirahat)
    .map((b) => ({ kiri: ((menit(b.mulai) - menit(awal)) / lama({ mulai: awal, selesai: akhir })) * 100, lebar: (lama(b) / lama({ mulai: awal, selesai: akhir })) * 100 }));
  const dasar = semua.length ? batang(`${awal}-${akhir}`) : [];
  return pekan.map((h) => ({ tanggal: h.tanggal, dasar, isi: h.libur ? [] : h.jadwal.flatMap((j) => batang(j.waktu)) }));
}

/** Nama dibaca turun per kolom seperti daftar absen cetak, tetapi disusun per baris supaya yang bersebelahan sama tinggi. */
export function susunNama<X>(siswa: X[], kolom: 1 | 2): { nomor: number; siswa: X }[][] {
  const tengah = Math.ceil(siswa.length / kolom);
  return siswa.slice(0, tengah).map((_, i) => (kolom === 1 ? [i] : [i, i + tengah]).filter((n) => n < siswa.length).map((n) => ({ nomor: n + 1, siswa: siswa[n] })));
}

export const JARAK_NAMA = 3;
const NAMA_MIN = 42, NAMA_MAKS = 56;

/** Susunan nama siswa di layar absen: satu kolom bila muat, selebihnya dua. Bila tetap tidak muat, baris terakhir tampak separuh supaya jelas masih ada lanjutannya. */
export function tataNama(tinggi: number, siswa: number): { kolom: 1 | 2; tinggiSel: number } {
  const muat = (baris: number) => Math.floor(tinggi / Math.max(1, baris)) - JARAK_NAMA;
  const kolom = muat(siswa) >= NAMA_MIN + 3 ? 1 : 2, pas = muat(Math.ceil(siswa / kolom));
  if (pas >= NAMA_MIN) return { kolom, tinggiSel: Math.min(NAMA_MAKS, pas) };
  const utuh = Math.floor(tinggi / (NAMA_MIN + JARAK_NAMA) - 0.5);
  return { kolom, tinggiSel: utuh < 1 ? NAMA_MIN : Math.max(NAMA_MIN, muat(utuh + 0.5)) };
}
