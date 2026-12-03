import { wajibLogin, pimpinanAtauTU } from "@/lib/auth";
import { db } from "@/lib/db";
import { NavGeser, NavSidebar, type GrupSidebar } from "@/components/sidebar";
import { StatusSinkron } from "@/components/status-sinkron";
import { TombolKeluar } from "@/components/tombol-keluar";
import { keluar } from "../login/aksi";

const NAMA_PERAN = { ADMIN: "Operator / TU", KEPALA: "Kepala Madrasah", GURU: "Guru" } as const;

export default async function LayoutAplikasi({ children }: LayoutProps<"/">) {
  const u = await wajibLogin();
  const admin = u.peran === "ADMIN";
  const [pengaturan, jumlah] = await Promise.all([
    db.pengaturan.findUnique({ where: { id: 1 }, select: { namaMadrasah: true } }),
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
  if (u.peran === "KEPALA" || admin) hariIni.item.push({ href: "/kepala", label: "Pantauan", ikon: "pantauan" });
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
  if (pimpinanAtauTU(u)) lainnya.item.push({ href: "/laporan", label: "Laporan Excel", ikon: "laporan" });
  if (admin) lainnya.item.push({ href: "/admin/pengaturan", label: "Pengaturan", ikon: "pengaturan" });
  lainnya.item.push({ href: "/akun", label: "Akun", ikon: "akun" });
  grup.push(lainnya);

  const namaMadrasah = pengaturan?.namaMadrasah ?? "Madrasah";
  const merek = (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200 bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-madrasah.png" alt="" width={26} height={26} className="h-[26px] w-[26px]" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">Asatidz Al-Ikhlas</p>
        <p className="truncate text-xs text-slate-500">{namaMadrasah}</p>
      </div>
    </div>
  );
  const inisial = u.nama.replace(/^((Drs?|Dra|H|Hj|Ust|Ustzh)\.\s*)+/, "").charAt(0).toUpperCase();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-6 border-r border-slate-200/80 bg-white px-3 py-5 lg:flex">
        <div className="px-2">{merek}</div>
        <div className="min-h-0 flex-1 overflow-y-auto"><NavSidebar grup={grup} /></div>
        <div className="flex items-center gap-2.5 border-t border-slate-200/80 px-2 pt-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[13px] font-semibold text-amber-950">{inisial}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-slate-900">{u.nama}</p>
            <p className="truncate text-xs text-slate-500">{NAMA_PERAN[u.peran]}</p>
          </div>
          <TombolKeluar aksi={keluar} />
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          {merek}
          <div className="flex shrink-0 items-center gap-1"><StatusSinkron /><TombolKeluar aksi={keluar} /></div>
        </div>
        <div className="px-4 pt-2 pb-2"><NavGeser grup={grup} /></div>
      </header>

      <main className="relative w-full min-w-0 px-4 py-5 lg:px-8 lg:py-7">
        <div className="absolute top-5 right-8 z-10 hidden lg:block"><StatusSinkron /></div>
        <div className="mx-auto max-w-[1360px]">{children}</div>
      </main>
    </div>
  );
}
