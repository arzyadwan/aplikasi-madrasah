type SiswaRekap = { id: string; nama: string; kelasId: string | null; aktif: boolean };

/**
 * Siswa yang tampil di rekap satu kelas. Yang menentukan adalah catatan absen di kelas itu, bukan kelas siswa sekarang,
 * supaya rekap lama tidak berubah setelah siswa pindah atau naik kelas.
 * `berjalan`: periode memuat hari ini, jadi siswa yang baru masuk ikut tampil walau belum punya catatan.
 */
export function anggotaRekap<T extends SiswaRekap>(siswa: readonly T[], kelasId: string, tercatat: ReadonlySet<string>, berjalan: boolean) {
  const anggotaSekarang = (s: T) => s.aktif && s.kelasId === kelasId;
  const pakaiDaftarSekarang = berjalan || tercatat.size === 0;
  const anggota = siswa.filter((s) => tercatat.has(s.id) || (pakaiDaftarSekarang && anggotaSekarang(s)))
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  return { anggota, bukanAnggotaLagi: anggota.filter((s) => !anggotaSekarang(s)) };
}
