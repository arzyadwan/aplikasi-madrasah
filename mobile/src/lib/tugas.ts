import { jamBuka, rentangWaktu } from "./waktu";

/** kini: bisa diisi sekarang. lewat: jamnya habis tetapi belum diisi. isi: sudah ada isiannya, di server atau di HP. */
export type KeadaanPelajaran = "isi" | "libur" | "nanti" | "kini" | "lewat";

/** Absen dibuka 10 menit sebelum mulai, jadi pelajaran sudah "kini" sejak saat itu. */
export function keadaanPelajaran(j: { waktu: string; terisi: boolean }, kini: string, libur = false): KeadaanPelajaran {
  if (j.terisi) return "isi";
  if (libur) return "libur";
  const [, selesai] = rentangWaktu(j.waktu);
  const buka = jamBuka(j.waktu);
  if (!buka || !selesai || kini < buka) return "nanti";
  return selesai <= kini ? "lewat" : "kini";
}

/** Kelas yang gurunya berhalangan, atau belum datang padahal jamnya sudah mulai. null: tidak perlu digantikan. */
export function keadaanPengganti(j: { waktu: string; statusGuru?: string | null; pertemuan: unknown }, kini: string): "nanti" | "kini" | "lewat" | null {
  if (j.pertemuan || j.statusGuru === "HADIR") return null;
  if (!j.statusGuru && (rentangWaktu(j.waktu)[0] ?? "99:99") > kini) return null;
  return keadaanPelajaran({ waktu: j.waktu, terisi: false }, kini) as "nanti" | "kini" | "lewat";
}
