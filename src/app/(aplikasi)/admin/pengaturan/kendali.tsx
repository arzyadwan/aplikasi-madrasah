"use client";

import { useState } from "react";

const pil = (aktif: boolean) => `h-8 rounded-full border px-3 text-xs font-medium transition-colors ${aktif ? "border-utama-700 bg-utama-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`;

/** Radius area madrasah: angka + penggeser + pilihan cepat, dengan pratinjau lingkaran berskala. */
export function KendaliRadius({ awal }: { awal: number }) {
  const [r, setR] = useState(awal);
  const skala = 0.42; // 1 m = 0,42 px; cincin bantu 100/200/300 m
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="radiusMeter" className="text-[13px] font-medium text-slate-700">Radius area madrasah</label>
          <span className="flex items-center gap-1.5">
            <input id="radiusMeter" name="radiusMeter" type="number" min={20} max={5000} value={r} onChange={(e) => setR(Number(e.target.value))}
              className="masukan h-9 w-24 text-right font-mono" />
            <span className="text-xs text-slate-500">meter</span>
          </span>
        </div>
        <input type="range" min={20} max={500} step={5} value={Math.min(r, 500)} onChange={(e) => setR(Number(e.target.value))}
          aria-label="Penggeser radius area madrasah" className="w-full accent-utama-700" />
        <div className="flex flex-wrap gap-1.5">
          {[50, 100, 150, 250].map((v) => <button key={v} type="button" className={pil(r === v)} aria-pressed={r === v} onClick={() => setR(v)}>{v} m</button>)}
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        <p className="border-b border-slate-200 px-3 py-2 text-[11.5px] font-medium text-slate-500">Pratinjau area absen</p>
        <svg viewBox="0 0 360 200" className="block w-full" role="img" aria-label={`Lingkaran radius ${r} meter`}>
          {[100, 200, 300].map((m) => <circle key={m} cx="180" cy="100" r={m * skala} fill="none" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="3 3" />)}
          <text x="184" y={100 - 100 * skala - 3} fill="#94a3b8" fontSize="9">100 m</text>
          <text x="184" y={100 - 200 * skala - 3} fill="#94a3b8" fontSize="9">200 m</text>
          <circle cx="180" cy="100" r={Math.min(r, 450) * skala} fill="rgba(0,90,49,0.10)" stroke="#005a31" strokeWidth="1.6" />
          <circle cx="180" cy="100" r="6" fill="#005a31" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>
    </div>
  );
}

/** Batas kirim data offline: angka + pilihan cepat. */
export function KendaliBatas({ awal }: { awal: number }) {
  const [j, setJ] = useState(awal);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <label htmlFor="batasSinkronJam" className="text-[13px] font-medium text-slate-700">Batas kirim data offline</label>
          <p className="text-xs text-slate-500">Batas waktu absen dan jurnal yang tersimpan di HP saat sinyal lemah boleh dikirim.</p>
        </div>
        <span className="flex items-center gap-1.5">
          <input id="batasSinkronJam" name="batasSinkronJam" type="number" min={1} max={240} value={j} onChange={(e) => setJ(Number(e.target.value))}
            className="masukan h-9 w-20 text-right font-mono" />
          <span className="text-xs text-slate-500">jam</span>
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[[24, "1 hari"], [48, "2 hari"], [72, "3 hari"], [168, "7 hari"]].map(([v, l]) => (
          <button key={v} type="button" className={pil(j === v)} aria-pressed={j === v} onClick={() => setJ(v as number)}>{v} jam ({l})</button>
        ))}
      </div>
    </div>
  );
}
