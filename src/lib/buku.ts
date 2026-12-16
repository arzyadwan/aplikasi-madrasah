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
