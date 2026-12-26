import { akhirBulan, tambahHari } from "./waktu";

export const TUTUP_BAWAAN = 25;

export const validTutup = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 31;

const bulanLain = (bulan: string, n: 1 | -1) => (n < 0 ? tambahHari(`${bulan}-01`, -1) : tambahHari(akhirBulan(`${bulan}-01`), 1)).slice(0, 7);
export const bulanSebelum = (bulan: string) => bulanLain(bulan, -1);
export const bulanSesudah = (bulan: string) => bulanLain(bulan, 1);

/** Di bulan pendek, tanggal tutup 29 sampai 31 berarti hari terakhir bulan itu. */
function hariTutup(bulan: string, tutup: number) {
  const akhir = akhirBulan(`${bulan}-01`), t = `${bulan}-${String(tutup).padStart(2, "0")}`;
  return t < akhir ? t : akhir;
}

/** Rentang satu bulan rekap. Tutup 25: Desember dihitung 26 November sampai 25 Desember. */
export function periodeRekap(bulan: string, tutup: number) {
  return { awal: tambahHari(hariTutup(bulanSebelum(bulan), tutup), 1), akhir: hariTutup(bulan, tutup) };
}

/** Bulan rekap yang memuat tanggal ini */
export function bulanRekap(tgl: string, tutup: number) {
  const bulan = tgl.slice(0, 7);
  return tgl <= hariTutup(bulan, tutup) ? bulan : bulanSesudah(bulan);
}

/** Sepekan setelah penutupan, rekap yang baru ditutup masih dibuka lebih dulu: hari penutupan bisa jatuh pada hari libur. */
export const bulanDibuka = (hariIni: string, tutup: number) => bulanRekap(tambahHari(hariIni, -7), tutup);
