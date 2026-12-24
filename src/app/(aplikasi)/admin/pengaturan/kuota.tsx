"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BarisAngka } from "./kartu";

/** `jadwal` = jam pelajaran per pekan tiap guru yang punya jadwal. Keterangannya ikut berubah saat angka kuota diketik. */
export function IsianKuota({ kuota, jadwal }: { kuota: number; jadwal: number[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(kuota);
  useEffect(() => {
    const form = ref.current?.closest("form");
    const kembali = () => setTimeout(() => setK(Number(ref.current?.querySelector("input")?.value) || kuota));
    form?.addEventListener("reset", kembali);
    return () => form?.removeEventListener("reset", kembali);
  }, [kuota]);
  const kurang = jadwal.filter((n) => n < k).length;
  return (
    <div ref={ref} className="space-y-4">
      <BarisAngka id="kuotaJpPerMinggu" label="Kuota per guru" keterangan="Jam pelajaran minimal tiap guru dalam sepekan." satuan="jam per pekan"
        min={1} max={60} defaultValue={kuota} onInput={(e) => setK(Number(e.currentTarget.value) || 0)} />
      {k > 0 && jadwal.length > 0 && (
        <p className={`rounded-[10px] border px-3.5 py-3 text-[13px] ${kurang ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
          {kurang ? <><b className="font-semibold">{kurang} dari {jadwal.length} guru</b> punya jadwal di bawah {k} jam per pekan.</> : <>Jadwal semua guru sudah {k} jam per pekan atau lebih.</>}{" "}
          <Link href="/kepala/jam-mengajar" className="font-medium text-utama-700 hover:underline">Lihat jam per guru</Link>
        </p>
      )}
    </div>
  );
}
