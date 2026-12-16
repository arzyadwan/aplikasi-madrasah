type Mapel = { id: string; nama: string };
export type PilihanMapel = { pilihan: Mapel[]; awal: string | null };

/**
 * Guru pengganti mengajarkan mapelnya sendiri, bukan mapel guru yang digantikan.
 * Urutan usulan: mapel yang ia ajar di kelas ini, mapel semula bila ia juga mengajarkannya, lalu mapelnya yang lain.
 * Mapel semula selalu bisa dipilih (hanya menjalankan tugas titipan). Tanpa jadwal tetap, mis. kepala madrasah,
 * semua mapel ditawarkan dan `awal` null: ia harus memilih sendiri.
 */
export function pilihanMapelPengganti({ mapelJadwal, kelasId, jadwalSaya, semua }: {
  mapelJadwal: Mapel; kelasId: string; jadwalSaya: readonly { kelasId: string; mapelId: string }[]; semua: readonly Mapel[];
}): PilihanMapel {
  const ajar = new Set(jadwalSaya.map((j) => j.mapelId));
  if (ajar.size === 0) return { pilihan: [...semua], awal: null };
  const diKelasIni = new Set(jadwalSaya.filter((j) => j.kelasId === kelasId).map((j) => j.mapelId));
  const peringkat = (m: Mapel) => (diKelasIni.has(m.id) ? 0 : 2) + (m.id === mapelJadwal.id ? 0 : 1);
  const milik = semua.filter((m) => ajar.has(m.id)).sort((a, b) => peringkat(a) - peringkat(b));
  return { pilihan: ajar.has(mapelJadwal.id) ? milik : [...milik, mapelJadwal], awal: milik[0]?.id ?? mapelJadwal.id };
}

/** Mapel yang dicatat server. `diminta` kosong = aplikasi versi lama, jadi dipilihkan. null = pilihan tidak sah. */
export function mapelPertemuan(p: PilihanMapel, diminta: string | null | undefined, mapelJadwalId: string): string | null {
  if (!diminta) return p.awal ?? mapelJadwalId;
  return p.pilihan.some((m) => m.id === diminta) ? diminta : null;
}

/** Nama mapel ringkas untuk ruang sempit, sama dengan di aplikasi HP: "Pendidikan Jasmani, Olahraga, ..." -> "PJOK". */
export function singkatMapel(nama: string): string {
  return nama.replace(/^Bahasa /, "B. ").replace(/^Pendidikan Agama Islam$/, "PAI")
    .replace(/^Pendidikan Jasmani.*$/, "PJOK").replace(/^Ilmu Pengetahuan Alam$/, "IPA").replace(/^Ilmu Pengetahuan Sosial$/, "IPS");
}
