import { Avatar, KepalaHalaman, Lencana } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormSandi } from "./form-sandi";

export const metadata: Metadata = { title: "Akun" };

const PERAN = { ADMIN: "Operator / TU", KEPALA: "Kepala madrasah", GURU: "Guru" } as const;
const HAK = {
  ADMIN: ["Data madrasah", "Jadwal & mapel", "Pantauan & jurnal", "Laporan Excel", "Pengaturan"],
  KEPALA: ["Pantauan harian", "Jurnal & pemeriksaan", "Rekap guru", "Laporan Excel"],
  GURU: ["Absen saya", "Isi jurnal & absen siswa", "Riwayat mengajar"],
} as const;

export default async function HalamanAkun() {
  const u = await wajibLogin();
  const [profil, pengaturan] = await Promise.all([
    db.pengguna.findUnique({ where: { id: u.id }, select: { nip: true, noHp: true, _count: { select: { jadwal: true } } } }),
    db.pengaturan.findUnique({ where: { id: 1 }, select: { namaMadrasah: true } }),
  ]);
  const hak = [...HAK[u.peran], ...(u.kelasWali.length ? [`Wali ${u.kelasWali.map((k) => k.nama).join(", ")}`] : [])];

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Lainnya" }, { label: "Akun saya" }]} judul="Akun saya" keterangan="Profil dan keamanan akun Anda." />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 gap-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3.5">
              <Avatar nama={u.nama} besar />
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-bold text-slate-900">{u.nama}</h2>
                <div className="mt-1"><Lencana nada="hijau">{PERAN[u.peran]}</Lencana></div>
                {pengaturan && <p className="mt-1 truncate text-xs text-slate-500">{pengaturan.namaMadrasah}</p>}
              </div>
            </div>
            <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100 text-[13px]">
              <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-slate-500">Nama pengguna</dt>
                <dd><span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-800">{u.username}</span></dd></div>
              {profil?.nip && <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">NIP</dt><dd className="font-mono text-slate-900">{profil.nip}</dd></div>}
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">No. HP / WhatsApp</dt><dd className="text-slate-900">{profil?.noHp || <span className="text-slate-400">Belum diisi</span>}</dd></div>
              <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-slate-500">Status akun</dt>
                <dd className="flex items-center gap-1.5 font-medium text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-500" />Aktif</dd></div>
              {u.peran !== "ADMIN" && <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Jadwal mengajar</dt><dd className="text-slate-900">{profil?._count.jadwal ?? 0} sesi/pekan</dd></div>}
            </dl>
            {u.peran !== "ADMIN" && <p className="mt-3 text-xs text-slate-500">Perubahan nama, NIP, atau nomor HP dilakukan oleh operator.</p>}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Ringkasan keamanan</h2>
              <Ikon nama="perisai" className="size-4 text-utama-700" />
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-utama-100 bg-utama-50 text-utama-700"><Ikon nama="kunci" className="size-4" /></span>
                <div><p className="text-[13px] font-semibold text-slate-900">Kata sandi</p><p className="text-xs text-slate-500">Mengganti kata sandi otomatis mengeluarkan akun ini dari perangkat lain.</p></div>
              </div>
              <div className="border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-medium text-slate-500">Hak akses {PERAN[u.peran]}</p>
                <div className="flex flex-wrap gap-1.5">{hak.map((h) => <span key={h} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11.5px] text-slate-700">{h}</span>)}</div>
              </div>
            </div>
          </section>
        </div>
        <FormSandi />
      </div>
    </div>
  );
}
