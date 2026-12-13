"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { tambahHari } from "@/lib/waktu";
import { Lencana } from "./nada";

export function PemilihTanggal({ nilai, maks, hariIni = maks }: { nilai: string; maks?: string; hariIni?: string }) {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  function alamat(tanggal: string) {
    const q = new URLSearchParams(params.toString());
    if (tanggal) q.set("tanggal", tanggal);
    else q.delete("tanggal");
    return `${path}?${q.toString()}`;
  }
  const panah = "grid size-8 place-items-center rounded-md text-lg leading-none text-slate-500 hover:bg-slate-50 hover:text-slate-900";
  return (
    <div className="inline-flex max-w-full items-center rounded-lg border border-slate-200 bg-white p-0.5">
      <Link href={alamat(tambahHari(nilai, -1))} aria-label="Hari sebelumnya" className={panah}>‹</Link>
      <input type="date" aria-label="Pilih tanggal" value={nilai} max={maks}
        className="min-w-0 rounded px-1 text-[12.5px] font-semibold text-slate-800 tabular-nums"
        onChange={(e) => { if (e.currentTarget.validity.valid) router.push(alamat(e.currentTarget.value)); }} />
      {nilai === hariIni && <Lencana kecil nada="hijau">Hari ini</Lencana>}
      {maks && nilai >= maks ? <span aria-hidden="true" className="grid size-8 place-items-center text-lg text-slate-300">›</span>
        : <Link href={alamat(tambahHari(nilai, 1))} aria-label="Hari berikutnya" className={panah}>›</Link>}
    </div>
  );
}
