"use client";

import { useEffect, useRef, useState } from "react";
import type { AkunPegawai } from "@/lib/daftar-pegawai";

const CARA = { baru: "Buat akun baru", hubungkan: "Hubungkan ke akun yang sudah ada", tanpa: "Tidak punya akun" } as const;
type Cara = keyof typeof CARA;

function DataAkun({ akun }: { akun?: AkunPegawai }) {
  return <>
    <label>Nama pengguna (untuk login) *<input name="username" className="masukan font-mono" defaultValue={akun?.username} required maxLength={40} autoCapitalize="none" autoComplete="off" placeholder="contoh: siti.aisyah" /></label>
    <label>Peran
      <select name="peran" className="masukan" defaultValue={akun?.peran ?? "GURU"}>
        <option value="GURU">Guru</option><option value="KEPALA">Kepala madrasah</option><option value="ADMIN">Operator / TU</option>
      </select>
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label>NIP / NUPTK<input name="nip" className="masukan" maxLength={30} defaultValue={akun?.nip ?? ""} /></label>
      <label>No. HP<input name="noHp" className="masukan" maxLength={20} defaultValue={akun?.noHp ?? ""} inputMode="tel" /></label>
    </div>
  </>;
}

/** Bagian akun pada formulir pegawai. Yang belum punya akun memilih dulu caranya, lalu hanya isian yang relevan yang tampil. */
export function IsianAkun({ akun, akunBebas, awal }: { akun?: AkunPegawai; akunBebas: { id: string; nama: string }[]; awal: Cara }) {
  const [cara, setCara] = useState<Cara>(awal);
  const ref = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    const kembali = () => setCara(awal);
    form?.addEventListener("reset", kembali);
    return () => form?.removeEventListener("reset", kembali);
  }, [awal]);
  if (akun) return <DataAkun akun={akun} />;
  return <>
    <label>Akun untuk login
      <select ref={ref} name="caraAkun" className="masukan" defaultValue={awal} onChange={(e) => setCara(e.target.value as Cara)}>
        {(Object.keys(CARA) as Cara[]).filter((c) => c !== "hubungkan" || akunBebas.length > 0).map((c) => <option key={c} value={c}>{CARA[c]}</option>)}
      </select>
    </label>
    {cara === "baru" && <>
      <DataAkun />
      <label>Kata sandi awal<input name="sandi" className="masukan" minLength={6} maxLength={100} autoComplete="off" placeholder="Kosongkan agar dibuat otomatis" /></label>
    </>}
    {cara === "hubungkan" && <label>Akun *
      <select name="akunId" className="masukan" required defaultValue="">
        <option value="" disabled>Pilih akun</option>
        {akunBebas.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
      </select>
      <span className="mt-1 block text-xs font-normal text-slate-500">Nama akun mengikuti nama di atas. Jam mengajar dan kehadiran diambil dari akun ini.</span>
    </label>}
    {cara === "tanpa" && <p className="text-[12.5px] text-slate-500">Kehadirannya diisi operator setiap bulan di Honor &amp; jam mengajar.</p>}
  </>;
}
