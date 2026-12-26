"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { periodeRekap, validTutup } from "@/lib/periode";
import { formatRentang, namaBulan } from "@/lib/waktu";
import { BarisAngka } from "./kartu";

/** Contoh periodenya ikut berubah saat tanggal diketik. `bulan` = bulan rekap yang sedang berjalan. */
export function IsianTutup({ tutup, bulan }: { tutup: number; bulan: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(tutup);
  useEffect(() => {
    const form = ref.current?.closest("form");
    const kembali = () => setTimeout(() => setT(Number(ref.current?.querySelector("input")?.value) || tutup));
    form?.addEventListener("reset", kembali);
    return () => form?.removeEventListener("reset", kembali);
  }, [tutup]);
  const p = validTutup(t) ? periodeRekap(bulan, t) : null;
  return (
    <div ref={ref} className="space-y-4">
      <BarisAngka id="tanggalTutup" label="Tanggal tutup" keterangan="Hari terakhir yang masuk hitungan bulan itu." satuan="tiap bulan"
        min={1} max={31} defaultValue={tutup} onInput={(e) => setT(Number(e.currentTarget.value))} />
      <div className="space-y-1 rounded-[10px] border border-slate-200 bg-slate-50 px-3.5 py-3 text-[13px] text-slate-600">
        {p ? <p>Contoh: {namaBulan(bulan)} dihitung dari <b className="font-semibold text-slate-900">{formatRentang(p.awal, p.akhir)}</b>.</p> : <p>Isi tanggal 1 sampai 31.</p>}
        {p && t !== tutup && <p className="text-amber-800">Rekap bulan-bulan sebelumnya ikut dihitung ulang dengan tanggal ini.</p>}
        <p>Jam seharusnya tiap guru mengikuti jadwalnya dan bisa diubah di <Link href="/laporan/pegawai" className="font-medium text-utama-700 hover:underline">Honor & jam mengajar</Link>.</p>
      </div>
    </div>
  );
}
