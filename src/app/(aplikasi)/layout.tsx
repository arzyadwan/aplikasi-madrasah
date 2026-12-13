import { wajibLogin, pimpinanAtauTU } from "@/lib/auth";
import { db } from "@/lib/db";
import { KerangkaSidebar, type GrupSidebar } from "@/components/sidebar";
import { StatusSinkron } from "@/components/status-sinkron";
import { TombolKeluar } from "@/components/tombol-keluar";
import { keluar } from "../login/aksi";
import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";

const NAMA_PERAN = { ADMIN: "Operator / TU", KEPALA: "Kepala Madrasah", GURU: "Guru" } as const;

export default async function LayoutAplikasi({ children }: LayoutProps<"/">) {
  const u = await wajibLogin();
  const admin = u.peran === "ADMIN";
  const [jumlah] = await Promise.all([
    admin
      ? Promise.all([
          db.pengguna.count({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } } }),
          db.siswa.count({ where: { aktif: true } }),
          db.kelas.count(),
          db.mapel.count(),
        ])
      : null,
  ]);

  const hariIni: GrupSidebar = { judul: "Hari ini", item: [] };
  if (admin) hariIni.item.push({ href: "/admin", label: "Beranda", ikon: "beranda" });
  if (u.peran === "KEPALA" || admin) hariIni.item.push({ href: "/kepala", label: "Pantauan harian", ikon: "pantauan" });
  if (u.peran === "GURU" || u.mengajar) hariIni.item.push({ href: "/guru", label: "Jadwal saya", ikon: "jadwal" });
  hariIni.item.push({ href: "/guru/absen", label: "Absen saya", ikon: "absen" });
  if (u.peran === "GURU" || u.mengajar) hariIni.item.push({ href: "/guru/riwayat", label: "Riwayat mengajar", ikon: "riwayat" });
  if (u.kelasWali.length > 0) hariIni.item.push({ href: "/wali", label: `Kelas ${u.kelasWali.map((k) => k.nama).join(", ")}`, ikon: "kelas" });
  if (pimpinanAtauTU(u)) {
    hariIni.item.push({ href: "/kepala/jurnal", label: "Jurnal mengajar", ikon: "jurnal" });
    hariIni.item.push({ href: "/kepala/guru", label: "Kehadiran guru", ikon: "guru" });
  }

  const grup: GrupSidebar[] = [hariIni];
  if (admin && jumlah) {
    const [guru, siswa, kelas, mapel] = jumlah;
    grup.push({ judul: "Data madrasah", item: [
      { href: "/admin/pengguna", label: "Guru & pengguna", ikon: "pengguna", jumlah: guru },
      { href: "/admin/siswa", label: "Siswa", ikon: "siswa", jumlah: siswa },
      { href: "/admin/kelas", label: "Kelas", ikon: "kelas", jumlah: kelas },
      { href: "/admin/mapel", label: "Mata pelajaran", ikon: "mapel", jumlah: mapel },
      { href: "/admin/jadwal", label: "Jadwal pelajaran", ikon: "jadwal" },
    ] });
  }
  const lainnya: GrupSidebar = { judul: "Lainnya", item: [] };
  if (pimpinanAtauTU(u)) lainnya.item.push({ href: "/kepala/jam-mengajar", label: "Jam mengajar", ikon: "jam" });
  if (pimpinanAtauTU(u)) lainnya.item.push({ href: "/laporan", label: "Laporan Excel", ikon: "laporan" });
  if (admin) lainnya.item.push({ href: "/admin/pengaturan", label: "Pengaturan", ikon: "pengaturan" });
  lainnya.item.push({ href: "/akun", label: "Akun saya", ikon: "akun" });
  grup.push(lainnya);

  const merek = (
    <div className="flex min-w-0 items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-madrasah.png" alt="Logo Al-Ikhlas" width={32} height={32} className="size-8 shrink-0" />
      <div className="min-w-0">
        <p className="truncate font-display text-sm font-semibold text-slate-900">{NAMA_APLIKASI}</p>
        <p className="truncate text-xs text-slate-500">{NAMA_SEKOLAH}</p>
      </div>
    </div>
  );
  const inisial = u.nama.replace(/^((Drs?|Dra|H|Hj|Ust|Ustzh)\.\s*)+/, "").charAt(0).toUpperCase();

  const avatar = <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[13px] font-semibold text-white">{inisial}</span>;
  const profil = (
    <div className="flex items-center gap-2.5 border-t border-slate-200/80 p-3">
      {avatar}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-slate-900">{u.nama}</p>
        <p className="truncate text-xs text-slate-500">{NAMA_PERAN[u.peran]}</p>
      </div>
      <TombolKeluar aksi={keluar} />
    </div>
  );
  const profilRingkas = <div className="flex justify-center border-t border-slate-200/80 py-3" title={`${u.nama} · ${NAMA_PERAN[u.peran]}`}>{avatar}</div>;

  return (
    <KerangkaSidebar grup={grup} merek={merek} profil={profil} profilRingkas={profilRingkas} status={<StatusSinkron />}>
      <div className="min-w-0">
        <main className="relative w-full min-w-0 px-4 py-5 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </KerangkaSidebar>
  );
}
