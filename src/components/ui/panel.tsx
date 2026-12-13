import type { ReactNode } from "react";
import { Lencana, warna, type InfoLencana, type Nada } from "./nada";

/** Satu panel putih untuk daftar data: bilah alat (chip, cari, urutan) di atas, isi (tabel), dan kaki "Menampilkan …". */
export function PanelDaftar({ alat, kaki, children, className = "" }: { alat?: ReactNode; kaki?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 overflow-clip rounded-xl border border-slate-200 bg-white ${className}`}>
      {alat && <div className="sticky top-12 z-10 flex min-w-0 flex-col gap-3 border-b border-slate-200 bg-white px-4 py-3.5 lg:static lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">{alat}</div>}
      <div className="min-w-0">{children}</div>
      {kaki && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-500">{kaki}</div>}
    </section>
  );
}

/** Kotak pencarian kecil yang mengirim ?q= lewat GET; parameter lain dipertahankan dengan input tersembunyi. */
export function KotakCari({ nilai, placeholder, tetap = {} }: { nilai: string; placeholder: string; tetap?: Record<string, string> }) {
  return (
    <form role="search" className="relative min-w-0 lg:w-72">
      {Object.entries(tetap).filter(([, v]) => v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /></svg>
      <input name="q" defaultValue={nilai} aria-label={placeholder} placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-utama-500 focus:ring-2 focus:ring-utama-100 focus:outline-none" />
    </form>
  );
}

type Props = { judul: ReactNode; jumlah?: number | string; keterangan?: ReactNode; aksi?: ReactNode; tanpaPadding?: boolean; children: ReactNode; className?: string; id?: string; terbuka?: boolean };

export function Panel({ judul, jumlah, keterangan, aksi, tanpaPadding, children, className = "", id, terbuka }: Props) {
  const bingkai = terbuka ? "space-y-2.5" : "overflow-clip rounded-xl border border-slate-200 bg-white";
  return (
    <section id={id} className={`min-w-0 ${bingkai} ${className}`}>
      <div className={`flex flex-wrap items-center justify-between gap-2 ${terbuka ? "" : "border-b border-slate-100 px-4 py-3.5"}`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[15px] font-semibold text-slate-900">{judul}</h2>
            {jumlah !== undefined && <Lencana>{jumlah}</Lencana>}
          </div>
          {keterangan && <div className="mt-0.5 text-xs text-slate-500">{keterangan}</div>}
        </div>
        {aksi && <div className="flex flex-wrap items-center gap-2">{aksi}</div>}
      </div>
      <div className={tanpaPadding || terbuka ? "min-w-0" : "min-w-0 p-4"}>{children}</div>
    </section>
  );
}

type Perhatian = { judul: string; jumlah?: number; nada?: Nada; lencana?: InfoLencana; children: ReactNode; aksi?: ReactNode };
export function KartuPerhatian({ judul, jumlah, nada = "netral", lencana, children, aksi }: Perhatian) {
  return (
    <article className={`flex min-w-0 flex-col gap-3 rounded-xl border border-l-[3px] border-slate-200 bg-white p-4 ${warna[nada].garis}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11.5px] font-semibold tracking-wide text-slate-500 uppercase">{judul}{jumlah !== undefined && ` (${jumlah})`}</h3>
        {lencana && <Lencana nada={lencana.nada}>{lencana.teks}</Lencana>}
      </div>
      <div className="min-w-0 text-[13px] text-slate-700">{children}</div>
      {aksi && <div className="mt-auto flex flex-wrap items-center gap-2">{aksi}</div>}
    </article>
  );
}
