/** Perhitungan murni untuk buku absen dan papan jam (tanpa database, agar mudah dites). */

export type KeadaanJadwal = "TERISI" | "LEWAT" | "BERJALAN" | "NANTI";

/** Keadaan satu jadwal terhadap jam acuan "HH:MM". Jadwal tanpa jam dianggap belum waktunya. */
export function keadaanJadwal(terisi: boolean, mulai: string | undefined, selesai: string | undefined, acuan: string): KeadaanJadwal {
  if (terisi) return "TERISI";
  if (!mulai || !selesai || acuan < mulai) return "NANTI";
  return selesai <= acuan ? "LEWAT" : "BERJALAN";
}

/** Semester madrasah: 1 = Juli–Desember, 2 = Januari–Juni. */
export function semesterDari(tanggal: string): { ke: 1 | 2; tahunAjaran: string; mulai: string; akhir: string } {
  const tahun = Number(tanggal.slice(0, 4));
  return Number(tanggal.slice(5, 7)) >= 7
    ? { ke: 1, tahunAjaran: `${tahun}/${tahun + 1}`, mulai: `${tahun}-07-01`, akhir: `${tahun}-12-31` }
    : { ke: 2, tahunAjaran: `${tahun - 1}/${tahun}`, mulai: `${tahun}-01-01`, akhir: `${tahun}-06-30` };
}

/** Persen hadir dari status yang tercatat saja; tatap muka tanpa catatan (siswa baru) tidak dihitung. */
export function persenHadir(status: (string | undefined)[]): number | null {
  const tercatat = status.filter((s) => s !== undefined);
  return tercatat.length ? Math.round((100 * tercatat.filter((s) => s === "H").length) / tercatat.length) : null;
}

export function hitungStatus(list: string[]) {
  const r = { H: 0, S: 0, I: 0, A: 0 };
  for (const s of list) if (s in r) r[s as keyof typeof r]++;
  return r;
}

/** Kolom absensi untuk menampilkan nama siswa yang tidak hadir. */
export const ABSENSI_BERNAMA = { select: { status: true, keterangan: true, siswa: { select: { nama: true } } } } as const;

export function siswaTidakHadir<S extends string>(absensi: { status: S; keterangan: string | null; siswa: { nama: string } }[]) {
  return absensi.filter((a) => a.status !== "H")
    .map((a) => ({ nama: a.siswa.nama, status: a.status, keterangan: a.keterangan }))
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

/** Awal bulan "YYYY-MM" dan awal bulan sesudahnya. */
export function rentangBulan(bulan: string): [string, string] {
  const [tahun, ke] = bulan.split("-").map(Number);
  return [`${bulan}-01`, ke === 12 ? `${tahun + 1}-01-01` : `${tahun}-${String(ke + 1).padStart(2, "0")}-01`];
}
