import { Avatar, KepalaHalaman, Lencana } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { jpPertemuan } from "@/lib/jam-mengajar";
import { FormSandi } from "./form-sandi";

export const metadata: Metadata = { title: "Akun" };

const PERAN = { ADMIN: "Operator / TU", KEPALA: "Kepala madrasah", GURU: "Guru" } as const;
export default async function HalamanAkun() {
  const u = await wajibLogin();
  const [profil, pengaturan] = await Promise.all([
    db.pengguna.findUnique({ where: { id: u.id }, select: { nip: true, noHp: true, jadwal: { select: { jamMulai: true, jamSelesai: true } } } }),
    db.pengaturan.findUnique({ where: { id: 1 }, select: { namaMadrasah: true } }),
  ]);

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman judul="Akun saya" keterangan="Data diri dan kata sandi Anda." />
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
              {u.peran !== "ADMIN" && <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Jadwal mengajar</dt><dd className="text-slate-900">{(profil?.jadwal ?? []).reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0)} jam per pekan</dd></div>}
            </dl>
            {u.kelasWali.length > 0 && <p className="mt-3 text-[13px] text-slate-600">Wali kelas {u.kelasWali.map((k) => k.nama).join(", ")}</p>}
            {u.peran !== "ADMIN" && <p className="mt-3 text-xs text-slate-500">Perubahan nama, NIP, atau nomor HP dilakukan oleh operator.</p>}
          </section>
        </div>
        <FormSandi />
      </div>
    </div>
  );
}
