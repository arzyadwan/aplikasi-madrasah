import { dariDbDate, hariSekolah, keDbDate, rentangTanggal, tambahHari, validTanggal } from "./waktu";

/** Hari libur madrasah; `dari` dan `sampai` ikut libur. Jumat selalu libur dan tidak perlu didaftarkan. */
export type Libur = { id: string; nama: string; dari: string; sampai: string };

export const MAKS_HARI_LIBUR = 120;

export const liburPada = (libur: readonly Libur[], tanggal: string) => libur.find((l) => l.dari <= tanggal && tanggal <= l.sampai);

export const hariMasuk = (libur: readonly Libur[]) => (tanggal: string) => hariSekolah(tanggal) && !liburPada(libur, tanggal);

export function masukBerikutnya(libur: readonly Libur[], tanggal: string): string {
  const masuk = hariMasuk(libur);
  let t = tambahHari(tanggal, 1);
  while (!masuk(t)) t = tambahHari(t, 1);
  return t;
}

/** Isi rentang libur: hari sekolah yang menjadi libur, Jumat di dalamnya, dan hari sekolah yang sudah lewat. */
export function kiraLibur(dari: string, sampai: string, hariIni: string) {
  const semua = rentangTanggal(dari, sampai);
  const sekolah = semua.filter(hariSekolah);
  return { hari: sekolah.length, jumat: semua.length - sekolah.length, lewat: sekolah.filter((t) => t < hariIni).length };
}

const nyata = (t: string) => validTanggal(t) && dariDbDate(keDbDate(t)) === t;

/** Pesan kesalahan isian, atau null bila boleh disimpan. `lain` = libur yang sudah ada selain yang sedang diubah. */
export function cekLibur(isi: Omit<Libur, "id">, lain: readonly Libur[]): string | null {
  if (!isi.nama.trim()) return "Isi nama libur.";
  if (!nyata(isi.dari) || !nyata(isi.sampai)) return "Isi tanggal mulai dan selesai.";
  if (isi.sampai < isi.dari) return "Tanggal selesai harus sesudah tanggal mulai.";
  if ((+keDbDate(isi.sampai) - +keDbDate(isi.dari)) / 86400000 >= MAKS_HARI_LIBUR) return `Satu libur paling lama ${MAKS_HARI_LIBUR} hari.`;
  const tabrak = lain.find((l) => l.dari <= isi.sampai && isi.dari <= l.sampai);
  return tabrak ? `Tanggalnya bertabrakan dengan ${tabrak.nama}.` : null;
}
