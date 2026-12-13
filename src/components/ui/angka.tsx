import type { ReactNode } from "react";
import { Ikon, type NamaIkon } from "../ikon";
import { Lencana, warna, type InfoLencana, type Nada } from "./nada";

export type Segmen = { nilai: number; nada: Nada | "hijauMuda" };

export function BarProgres({ segmen }: { segmen: readonly Segmen[] }) {
  return (
    <div aria-hidden="true" className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      {segmen.map(({ nilai, nada }, i) => <span key={i} className={nada === "hijauMuda" ? "bg-emerald-300" : warna[nada].bar} style={{ width: `${Math.min(100, Math.max(0, nilai))}%` }} />)}
    </div>
  );
}

type Angka = number | string;
const tampil = (nilai: Angka) => typeof nilai === "number" ? nilai.toLocaleString("id-ID") : nilai;

type Props = {
  label: string;
  nilai: Angka;
  penyebut?: Angka;
  satuan?: string;
  /** Badge kecil di kanan atas (mis. persen). */
  lencana?: InfoLencana;
  /** Isi teks tambahan di kanan atas, bila tidak ada lencana atau ikon. */
  sudut?: ReactNode;
  /** Ikon dalam kotak di kanan atas, bila tidak ada lencana. */
  ikon?: NamaIkon;
  nadaNilai?: Nada;
  progres?: readonly Segmen[];
  keterangan?: ReactNode;
};

export function KartuAngka({ label, nilai, penyebut, satuan, lencana, sudut, ikon, nadaNilai, progres, keterangan }: Props) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
      <dt className="flex min-h-7 min-w-0 items-center justify-between gap-2 break-words text-[12.5px] font-medium text-slate-600">
        {label}
        {lencana ? <Lencana kecil nada={lencana.nada}>{lencana.teks}</Lencana>
          : sudut ? sudut
          : ikon &&<span className="grid size-7 place-items-center rounded-lg border border-slate-200 text-slate-500"><Ikon nama={ikon} className="size-4" /></span>}
      </dt>
      <dd className="mt-2 flex flex-wrap items-baseline gap-1.5 tabular-nums">
        <strong className={`font-display text-[22px] leading-none font-bold tracking-tight sm:text-[26px] ${nadaNilai ? warna[nadaNilai].teks : "text-slate-900"}`}>{tampil(nilai)}</strong>
        {penyebut !== undefined && <span className="text-sm font-medium text-slate-400">/ {tampil(penyebut)}</span>}
        {satuan && <span className="text-[13px] text-slate-400">{satuan}</span>}
      </dd>
      {progres && <dd className="mt-3"><BarProgres segmen={progres} /></dd>}
      {keterangan && <dd className="mt-auto min-w-0 break-words pt-3 text-[11px] text-slate-500 line-clamp-2 sm:text-xs sm:line-clamp-none">{keterangan}</dd>}
    </div>
  );
}

export function DeretKartuAngka({ children, label = "Ringkasan" }: { children: ReactNode; label?: string }) {
  return <dl aria-label={label} className="grid min-w-0 grid-cols-2 gap-2.5 sm:gap-3.5 xl:grid-cols-4">{children}</dl>;
}
