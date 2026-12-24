export const SISWA_KELAS = { judul: "Siswa & kelas", tab: [{ href: "/admin/siswa", label: "Siswa" }, { href: "/admin/kelas", label: "Kelas" }] as const };
export const JADWAL_MAPEL = { judul: "Jadwal & mapel", tab: [{ href: "/admin/jadwal", label: "Jadwal pelajaran" }, { href: "/admin/mapel", label: "Mata pelajaran" }] as const };
export const HONOR_JAM = { judul: "Honor & jam mengajar", tab: [{ href: "/laporan/pegawai", label: "Rekap bulanan" }, { href: "/kepala/jam-mengajar", label: "Jam per semester" }] as const };
export const PENGATURAN = { judul: "Pengaturan", tab: [{ href: "/admin/pengaturan", label: "Madrasah & absensi" }, { href: "/admin/pengaturan?tab=waktu", label: "Jam & semester" }, { href: "/admin/pengaturan?tab=libur", label: "Hari libur" }] as const };

/** `cocok` = halaman lain yang dibuka lewat tab, tetapi menunya tetap item ini. */
export type ItemMenu = { href: string; cocok?: readonly string[] };

/** Alamat menu yang aktif: awalan terpanjang yang cocok menang, mis. /laporan/pegawai atas /laporan. */
export function itemAktif(path: string, item: readonly ItemMenu[]) {
  const kandidat = item.flatMap((i) => [{ href: i.href, utama: i.href }, ...(i.cocok ?? []).map((href) => ({ href, utama: i.href }))]);
  return kandidat
    .filter((i) => path === i.href || path.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.utama;
}
