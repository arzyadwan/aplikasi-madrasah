"use client";

import { useState } from "react";
import { cekLibur, kiraLibur, type Libur } from "@/lib/libur";

/** Isian nama dan tanggal libur, dengan perkiraan dampaknya sebelum disimpan. */
export function IsianLibur({ awal, lain, hariIni }: { awal: Omit<Libur, "id">; lain: Libur[]; hariIni: string }) {
  const [dari, setDari] = useState(awal.dari);
  const [sampai, setSampai] = useState(awal.sampai);
  const galat = dari && sampai ? cekLibur({ nama: "x", dari, sampai }, lain) : null;
  const k = dari && sampai && !galat ? kiraLibur(dari, sampai, hariIni) : null;

  return (
    <>
      <label className="block">Nama libur
        <input name="nama" className="masukan" required maxLength={80} defaultValue={awal.nama} placeholder="Contoh: Maulid Nabi" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">Mulai
          <input name="dari" type="date" className="masukan min-w-0" required value={dari} onChange={(e) => {
            const t = e.target.value;
            setDari(t);
            if (!sampai || sampai < t) setSampai(t);
          }} /></label>
        <label className="block min-w-0">Selesai
          <input name="sampai" type="date" className="masukan min-w-0" required min={dari || undefined} value={sampai} onChange={(e) => setSampai(e.target.value)} /></label>
      </div>
      <p aria-live="polite" className={`rounded-lg border px-3.5 py-3 text-[13px] ${galat ? "border-red-200 bg-red-50 text-red-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
        {galat ?? (!k ? "Pilih tanggal untuk melihat jumlah hari sekolahnya." : <>
          <b className="font-semibold text-slate-900">{k.hari} hari sekolah</b> menjadi libur{k.jumat > 0 && `, di luar ${k.jumat} hari Jumat`}.
          {k.lewat > 0 && ` ${k.lewat} hari di antaranya sudah lewat, jadi laporan tanggal itu ikut berubah. Jurnal dan absen yang sudah diisi tidak dihapus.`}
        </>)}
      </p>
    </>
  );
}
