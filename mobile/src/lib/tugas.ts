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

export type Tugas<J> =
  | { jenis: "perbaiki" | "libur" | "datang" | "halangan" | "selesai" | "kosong" }
  | { jenis: "kini" | "lewat" | "nanti"; pelajaran: J };

/** Satu hal paling penting untuk dikerjakan guru saat ini. */
export function tugasBerikut<J extends { waktu: string; terisi: boolean }>(d: {
  jadwal: J[]; kini: string; libur: boolean; datang: "belum" | "hadir" | "halangan" | "ditolak";
}): Tugas<J> {
  if (d.datang === "ditolak") return { jenis: "perbaiki" };
  if (d.datang === "halangan") return { jenis: "halangan" };
  if (d.libur) return { jenis: "libur" };
  if (d.datang === "belum") return { jenis: "datang" };
  for (const jenis of ["kini", "lewat", "nanti"] as const) {
    const pelajaran = d.jadwal.find((j) => keadaanPelajaran(j, d.kini) === jenis);
    if (pelajaran) return { jenis, pelajaran };
  }
  return { jenis: d.jadwal.length ? "selesai" : "kosong" };
}

/** Kelas yang gurunya berhalangan, atau belum datang padahal jamnya sudah mulai. null: tidak perlu digantikan. */
export function keadaanPengganti(j: { waktu: string; statusGuru?: string | null; pertemuan: unknown }, kini: string): "nanti" | "kini" | "lewat" | null {
  if (j.pertemuan || j.statusGuru === "HADIR") return null;
  if (!j.statusGuru && (rentangWaktu(j.waktu)[0] ?? "99:99") > kini) return null;
  return keadaanPelajaran({ waktu: j.waktu, terisi: false }, kini) as "nanti" | "kini" | "lewat";
}
