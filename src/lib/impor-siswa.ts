export type BarisSiswa = { nis: string | null; nisn: string | null; nama: string; jk: "L" | "P"; kelasId: string | null };
type SiswaAda = BarisSiswa & { id: string };

const kunciNama = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Menentukan tiap baris impor milik siswa yang mana (id), atau null bila siswa baru.
 * Urutan: NIS, NISN, lalu nama + jenis kelamin + kelas selama NIS keduanya tidak bertentangan.
 * Satu siswa hanya dipakai satu baris, jadi dua anak bernama sama di satu kelas tetap dua orang.
 */
export function cocokkanSiswa(ada: readonly SiswaAda[], data: readonly BarisSiswa[]): (string | null)[] {
  const terpakai = new Set<string>();
  const hasil: (string | null)[] = data.map(() => null);
  const cari = (cocok: (s: SiswaAda, d: BarisSiswa) => boolean) => data.forEach((d, i) => {
    if (hasil[i]) return;
    const s = ada.find((x) => !terpakai.has(x.id) && cocok(x, d));
    if (s) { hasil[i] = s.id; terpakai.add(s.id); }
  });
  cari((s, d) => !!d.nis && s.nis === d.nis);
  cari((s, d) => !!d.nisn && s.nisn === d.nisn && (!s.nis || !d.nis));
  cari((s, d) => (!s.nis || !d.nis) && (!s.nisn || !d.nisn) && s.jk === d.jk && s.kelasId === d.kelasId && kunciNama(s.nama) === kunciNama(d.nama));
  return hasil;
}

export function nisKembar(data: readonly BarisSiswa[]): string[] {
  const nis = data.flatMap((d) => d.nis ?? []);
  return [...new Set(nis.filter((n, i) => nis.indexOf(n) !== i))];
}

/** Pecah tempelan Excel menjadi kolom. Hanya ujung kanan yang dirapikan: kolom kosong di awal (NIS belum ada) harus tetap terhitung. */
export function kolomTempelan(teks: string): string[][] {
  return teks.split(/\r?\n/).map((b) => b.trimEnd()).filter((b) => b.trim())
    .map((b) => b.split(b.includes("\t") ? "\t" : b.includes(";") ? ";" : ",").map((x) => x.trim()));
}
