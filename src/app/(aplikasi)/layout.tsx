import Link from "next/link";
import { wajibLogin, pimpinanAtauTU } from "@/lib/auth";
import { db } from "@/lib/db";
import { KerangkaSidebar, type GrupSidebar, type ItemSidebar } from "@/components/sidebar";
import { AkunSinkron, StatusSinkron } from "@/components/status-sinkron";
import { TombolKeluar } from "@/components/tombol-keluar";
import { keluar } from "../login/aksi";
import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";
import { keDbDate, tanggalLokal } from "@/lib/waktu";

const NAMA_PERAN = { ADMIN: "Operator / TU", KEPALA: "Kepala Madrasah", GURU: "Guru" } as const;

export default async function LayoutAplikasi({ children }: LayoutProps<"/">) {
  const u = await wajibLogin();
  const admin = u.peran === "ADMIN";
  const jurnalBelumDiperiksa = u.peran === "KEPALA"
    ? await db.pertemuan.count({ where: { tanggal: keDbDate(tanggalLokal()), diperiksaPada: null } })
    : 0;

  const hariIni: GrupSidebar = { judul: "Hari ini", item: [] };
  if (pimpinanAtauTU(u)) hariIni.item.push({ href: "/beranda", label: "Beranda", ikon: "beranda" });
  if (u.peran === "GURU" || u.mengajar) hariIni.item.push({ href: "/guru", label: "Jadwal saya", ikon: "jadwal" });
  if (u.peran === "GURU") hariIni.item.push({ href: "/guru/absen", label: "Absen saya", ikon: "absen" });
  if (u.peran === "GURU" || u.mengajar) hariIni.item.push({ href: "/guru/riwayat", label: "Riwayat mengajar", ikon: "riwayat", ...(u.peran === "GURU" && { cocok: ["/jurnal"] }) });
  if (u.kelasWali.length > 0) hariIni.item.push({ href: "/wali", label: `Kelas ${u.kelasWali.map((k) => k.nama).join(", ")}`, ikon: "kelas", ...(u.peran !== "ADMIN" && { cocok: ["/siswa"] }) });
  if (pimpinanAtauTU(u)) {
    hariIni.item.push({ href: "/kepala/jurnal", label: "Jurnal mengajar", ikon: "jurnal", jumlah: jurnalBelumDiperiksa, ketJumlah: "belum diperiksa", cocok: ["/jurnal"] });
    hariIni.item.push({ href: "/kepala/guru", label: "Kehadiran pegawai", ikon: "guru", ...(!admin && { cocok: ["/pegawai"] }) });
  }

  const grup: GrupSidebar[] = [hariIni];
  if (admin) {
    grup.push({ judul: "Data madrasah", item: [
      { href: "/admin/pengguna", label: "Pegawai", ikon: "pengguna", cocok: ["/pegawai"] },
      { href: "/admin/siswa", label: "Siswa & kelas", ikon: "siswa", cocok: ["/admin/kelas", "/siswa"] },
      { href: "/admin/jadwal", label: "Jadwal & mapel", ikon: "jadwal", cocok: ["/admin/mapel"] },
    ] });
  }
  if (pimpinanAtauTU(u)) grup.push({ judul: "Laporan", item: [
    { href: "/laporan/pegawai", label: "Honor & jam mengajar", ikon: "jam", cocok: ["/kepala/jam-mengajar"] },
    { href: "/laporan", label: "Laporan Excel", ikon: "laporan" },
  ] });
  if (admin) grup.push({ judul: "Sistem", item: [{ href: "/admin/pengaturan", label: "Pengaturan", ikon: "pengaturan" }] });
  const lainnya: ItemSidebar[] = [{ href: "/akun", label: "Akun saya", ikon: "akun" }];
  if (!admin && !u.kelasWali.length) lainnya.push({ href: "/siswa", label: "Detail siswa", ikon: "siswa" });
  if (u.peran !== "GURU") lainnya.push({ href: "/guru/absen", label: "Absen saya", ikon: "absen" });

  // eslint-disable-next-line @next/next/no-img-element
  const logo = <img src="/logo-madrasah.png" alt="Logo Al-Ikhlas" width={32} height={32} className="size-8 shrink-0" />;
  const merek = (
    <div className="flex min-w-0 items-center gap-2.5">
      {logo}
      <div className="min-w-0">
        <p className="truncate font-display text-sm font-semibold text-slate-900">{NAMA_APLIKASI}</p>
        <p className="truncate text-xs text-slate-500">{NAMA_SEKOLAH}</p>
      </div>
    </div>
  );
  const inisial = u.nama.replace(/^((Drs?|Dra|H|Hj|Ust|Ustzh)\.\s*)+/, "").charAt(0).toUpperCase();

  const avatar = <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-utama-700 text-[13px] font-semibold text-white">{inisial}</span>;
  const profil = (
    <div className="flex items-center gap-2.5 border-t border-slate-200/80 p-3">
      <Link href="/akun" title="Akun saya" className="-m-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-utama-700">
        {avatar}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-slate-900">{u.nama}</p>
          <p className="truncate text-xs text-slate-500">{NAMA_PERAN[u.peran]}</p>
        </div>
      </Link>
        <TombolKeluar aksi={keluar} penggunaId={u.id} />
    </div>
  );
  const profilRingkas = (
    <div className="flex flex-col items-center gap-1.5 border-t border-slate-200/80 py-3">
      <Link href="/akun" title={`Akun saya, ${u.nama}`} aria-label="Akun saya" className="rounded-full hover:ring-4 hover:ring-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-utama-700">{avatar}</Link>
      <TombolKeluar aksi={keluar} penggunaId={u.id} />
    </div>
  );

  return (
    <AkunSinkron penggunaId={u.id}>
      <KerangkaSidebar grup={grup} lainnya={lainnya} merek={merek} logo={logo} profil={profil} profilRingkas={profilRingkas} status={<StatusSinkron />}>
        <div className="min-w-0">
          <main className="relative w-full min-w-0 px-4 py-5 lg:px-8 lg:py-7">
            {children}
          </main>
        </div>
      </KerangkaSidebar>
    </AkunSinkron>
  );
}
