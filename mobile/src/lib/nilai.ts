export const TUGAS = ["T1", "T2", "T3", "T4", "T5", "T6"] as const;
export const ULANGAN = ["UH1", "UH2", "UH3", "UH4", "UH5", "UH6"] as const;
export const KOLOM = [...TUGAS, ...ULANGAN, "NU"] as const;
export type Kolom = typeof KOLOM[number];
export type Nilai = Partial<Record<Kolom, number>>;
export type Sel = { siswaId: string; kolom: Kolom; nilai: number | null };

export function hitungNilai(nilai: Nilai) {
  const ringkas = (kolom: readonly Kolom[]) => {
    const angka = kolom.map((k) => nilai[k]).filter((n) => n !== undefined);
    const total = angka.reduce((jumlah, n) => jumlah + Math.round(n * 100), 0);
    return { total, jumlah: angka.length, rata: angka.length ? total / (100 * angka.length) : null };
  };
  const t = ringkas(TUGAS);
  const u = ringkas(ULANGAN);
  const dasar = { tugas: t.rata, uh: u.rata };
  if (!t.jumlah || !u.jumlah) return { ...dasar, harian: null, akhir: null, rapor: null };
  const bobotHarian = t.total * u.jumlah + 3 * u.total * t.jumlah;
  const pembagi = 400 * t.jumlah * u.jumlah;
  const harian = bobotHarian / pembagi;
  if (nilai.NU === undefined) return { ...dasar, harian, akhir: null, rapor: null };
  // Hitung dengan satuan perseratus agar nilai tepat x,5 selalu dibulatkan ke atas.
  const bobotAkhir = bobotHarian + 8 * Math.round(nilai.NU * 100) * t.jumlah * u.jumlah;
  const akhir = bobotAkhir / (3 * pembagi);
  return { ...dasar, harian, akhir, rapor: Math.floor((bobotAkhir + 1.5 * pembagi) / (3 * pembagi)) };
}

export type BukuNilai = {
  pilihan: { kelasId: string; kelas: string; mapelId: string; mapel: string }[];
  aktif: BukuNilai["pilihan"][number] | null;
  semester: string;
  semesterPilihan: { mulai: string; label: string }[];
  siswa: { id: string; nis: string | null; nama: string; persen: number | null; nilai: Nilai; hasil: ReturnType<typeof hitungNilai> }[];
};

export const formatNilai = (n: number | null) => n === null ? "-" : n.toLocaleString("id-ID", { maximumFractionDigits: 2 });

export function nilaiDariTeks(teks: string) {
  if (!teks.trim()) return null;
  const angka = Number(teks.trim().replace(",", "."));
  if (!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(teks.trim()) || angka > 100) throw new Error("Masukkan nilai 0–100 dengan maksimal dua angka desimal.");
  return angka;
}
