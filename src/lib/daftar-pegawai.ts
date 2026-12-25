/** Semua pemegang akun adalah pegawai. Kelompok dan jabatan awalnya mengikuti peran akun dan bisa diubah operator. */
export const DARI_PERAN = {
  KEPALA: { kelompok: "KEPONDOKAN", jabatan: "KEPALA MADRASAH" },
  GURU: { kelompok: "GURU", jabatan: null },
  ADMIN: { kelompok: "STAF", jabatan: "OPERATOR" },
} as const;

export type AkunPegawai = { id: string; nama: string; username: string; peran: "GURU" | "KEPALA" | "ADMIN"; nip: string | null; noHp: string | null; aktif: boolean; kelasWali?: readonly { nama: string }[]; jadwal?: readonly { jamMulai: number; jamSelesai: number }[] };
export type DataPegawai = { id: string; nama: string; kelompok: string; urutan: number; jabatan: string | null; tugasTambahan: string | null; aktif: boolean; penggunaId: string | null };
export type BarisPegawai = { kunci: string; nama: string; akun: AkunPegawai | null; pegawai: DataPegawai | null };

/** Satu baris per orang: pegawai yang terhubung menyatu dengan akunnya. Yang masih aktif di atas, lalu menurut nama. */
export function gabungPegawai(akun: readonly AkunPegawai[], pegawai: readonly DataPegawai[]): BarisPegawai[] {
  const olehAkun = new Map(akun.map((a) => [a.id, a]));
  const terpakai = new Set<string>();
  const hasil: BarisPegawai[] = pegawai.map((p) => {
    const a = p.penggunaId ? olehAkun.get(p.penggunaId) ?? null : null;
    if (a) terpakai.add(a.id);
    return { kunci: a?.id ?? p.id, nama: p.nama, akun: a, pegawai: p };
  });
  for (const a of akun) if (!terpakai.has(a.id)) hasil.push({ kunci: a.id, nama: a.nama, akun: a, pegawai: null });
  const aktif = (x: BarisPegawai) => Number(Boolean(x.akun?.aktif || x.pegawai?.aktif));
  return hasil.sort((a, b) => aktif(b) - aktif(a) || a.nama.localeCompare(b.nama, "id"));
}
