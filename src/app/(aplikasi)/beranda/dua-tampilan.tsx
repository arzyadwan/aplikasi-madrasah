"use client";

import { useState } from "react";
import { PapanJadwal } from "@/components/papan-jadwal";
import type { Blok, IstirahatPapan, SelPapan } from "@/lib/data-beranda";
import type { KelasPantauan } from "./rekap-kelas";
import { TabelKelas } from "./tabel-kelas";

const TAMPILAN = [{ id: "papan", label: "Papan jadwal" }, { id: "siswa", label: "Kehadiran siswa" }] as const;

/** Satu panel dengan dua sudut pandang atas hari yang sama: kelas × jam, atau siswa per kelas. */
export function DuaTampilan({ blok, istirahat, papan, perKelas, bolehTunjuk }: {
  blok: Blok[]; istirahat: IstirahatPapan[]; papan: { id: string; nama: string; siswa: number; sel: SelPapan[] }[]; perKelas: KelasPantauan[]; bolehTunjuk: boolean;
}) {
  const [tampil, setTampil] = useState<(typeof TAMPILAN)[number]["id"]>("papan");
  const pilihan = (
    <span role="group" aria-label="Tampilan" className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {TAMPILAN.map((t) => (
        <button key={t.id} type="button" aria-pressed={tampil === t.id} onClick={() => setTampil(t.id)}
          className={`rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors ${tampil === t.id ? "bg-white text-slate-900 ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-900"}`}>{t.label}</button>
      ))}
    </span>
  );
  return tampil === "papan" ? <PapanJadwal blok={blok} istirahat={istirahat} papan={papan} pilihan={pilihan} bolehTunjuk={bolehTunjuk} /> : <TabelKelas kelas={perKelas} pilihan={pilihan} />;
}
