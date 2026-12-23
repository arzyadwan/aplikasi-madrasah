import type { StatusSiswa } from "./tipe";

export type Perubahan = { siswaId: string; nama: string; dari: StatusSiswa; menjadi: StatusSiswa };
type Kiriman = { siswaId: string; semula: string; menjadi: string };

const STATUS: readonly string[] = ["H", "S", "I", "A"];

/** Pada harinya sendiri jurnal masih dipegang gurunya, jadi koreksi baru dibuka setelah hari itu lewat. */
export function bolehKoreksi(peran: string, tanggal: string, hariIni: string) {
  return (peran === "ADMIN" || peran === "KEPALA") && tanggal < hariIni;
}

export function hitungKoreksi(
  kini: readonly { siswaId: string; nama: string; status: StatusSiswa }[],
  kiriman: readonly Kiriman[],
  alasanMentah: string,
): { alasan: string; perubahan: Perubahan[] } | { galat: string } {
  const alasan = alasanMentah.trim();
  if (!alasan) return { galat: "Isi alasan koreksi." };
  const peta = new Map(kini.map((k) => [k.siswaId, k]));
  const perubahan: Perubahan[] = [];
  for (const k of kiriman) {
    if (k.semula === k.menjadi) continue;
    if (!STATUS.includes(k.menjadi)) return { galat: "Status kehadiran tidak dikenal." };
    const s = peta.get(k.siswaId);
    if (!s || s.status !== k.semula) return { galat: "Kehadiran di jurnal ini sudah berubah sejak halaman dibuka. Muat ulang halaman, lalu ulangi koreksinya." };
    perubahan.push({ siswaId: s.siswaId, nama: s.nama, dari: s.status, menjadi: k.menjadi as StatusSiswa });
  }
  return perubahan.length ? { alasan, perubahan } : { galat: "Belum ada kehadiran yang diubah." };
}

/** Nama siswa, dengan NIS bila ada nama yang sama di jurnal itu. */
export function namaBeda(s: { nama: string; nis: string | null }, semua: readonly { nama: string }[]) {
  return semua.filter((x) => x.nama === s.nama).length > 1 ? `${s.nama} (${s.nis ? `NIS ${s.nis}` : "tanpa NIS"})` : s.nama;
}
