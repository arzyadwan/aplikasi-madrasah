export type Jam = { mulai: string; selesai: string };

export const ISTIRAHAT_MAKS = 180;
const AKHIR_HARI = 23 * 60 + 59;

export const menit = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
export const pukul = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export const lamaJam = (j: Jam) => (j.mulai && j.selesai ? menit(j.selesai) - menit(j.mulai) : 0);

/** Lama istirahat (menit) tepat sebelum jam pada indeks `i`. */
export function jedaSebelum(daftar: Jam[], i: number) {
  const sblm = daftar[i - 1];
  return sblm?.selesai && daftar[i]?.mulai ? Math.max(menit(daftar[i].mulai) - menit(sblm.selesai), 0) : 0;
}

/** `setelah`: nomor jam pelajaran tepat sebelum istirahat. */
export type Istirahat = Jam & { setelah: number };

/** Semua istirahat dalam sehari, dari jeda di antara jam pelajaran yang sudah berurutan. */
export const daftarIstirahat = (jam: readonly (Jam & { jamKe: number })[]): Istirahat[] =>
  jam.slice(1).flatMap((j, i) => (menit(j.mulai) > menit(jam[i].selesai) ? [{ setelah: jam[i].jamKe, mulai: jam[i].selesai, selesai: j.mulai }] : []));

/** Istirahat yang jatuh di tengah satu pelajaran, bukan yang tepat sebelum atau sesudahnya. */
export const istirahatDiTengah = <T extends Istirahat>(istirahat: readonly T[], jamMulai: number, jamSelesai: number): T[] =>
  istirahat.filter((r) => jamMulai <= r.setelah && r.setelah < jamSelesai);

/**
 * Mengatur lama istirahat sebelum jam pada indeks `i`; jam itu dan semua jam sesudahnya ikut bergeser.
 * Mengembalikan null bila pergeseran melewati tengah malam atau waktunya belum lengkap.
 */
export function aturIstirahat(daftar: Jam[], i: number, lama: number): Jam[] | null {
  const sblm = daftar[i - 1];
  if (!sblm?.selesai || !daftar[i]?.mulai || !Number.isInteger(lama) || lama < 0 || lama > ISTIRAHAT_MAKS) return null;
  const geser = menit(sblm.selesai) + lama - menit(daftar[i].mulai);
  const hasil = daftar.map((j, n) => (n < i ? j : {
    mulai: j.mulai && pukul(menit(j.mulai) + geser),
    selesai: j.selesai && pukul(menit(j.selesai) + geser),
  }));
  return hasil.some((j) => [j.mulai, j.selesai].some((w) => w && menit(w) > AKHIR_HARI)) ? null : hasil;
}
