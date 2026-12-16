import type { StatusGuru } from "./tipe";
import { validTanggal } from "./waktu";

/** Status yang boleh dicatat operator untuk orang lain. HADIR tidak termasuk: wajib lokasi dan foto dari orangnya. */
export const STATUS_CATATAN = ["IZIN", "SAKIT", "DINAS", "CUTI"] as const satisfies readonly StatusGuru[];
export type StatusCatatan = (typeof STATUS_CATATAN)[number];

/** Penanda di idKlien: absen ini dicatat operator, bukan dikirim dari HP pegawai. */
const AWALAN = "operator:";
export const idCatatanOperator = (acak: string) => `${AWALAN}${acak}`;
export const dicatatOperator = (idKlien: string) => idKlien.startsWith(AWALAN);

export function periksaCatatan(d: { status: string; keterangan: string; tanggal: string; hariIni: string }):
  { boleh: true; status: StatusCatatan; keterangan: string } | { boleh: false; alasan: string } {
  const status = STATUS_CATATAN.find((s) => s === d.status);
  if (!status) return { boleh: false, alasan: "Pilih izin, sakit, dinas luar, atau cuti." };
  if (!validTanggal(d.tanggal)) return { boleh: false, alasan: "Tanggal tidak valid." };
  if (d.tanggal > d.hariIni) return { boleh: false, alasan: "Tanggal itu belum tiba." };
  const keterangan = d.keterangan.trim();
  if (!keterangan) return { boleh: false, alasan: "Tulis keterangannya, misalnya \"Demam, kabar lewat telepon\"." };
  return { boleh: true, status, keterangan };
}
