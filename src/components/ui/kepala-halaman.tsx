import Link from "next/link";
import type { ReactNode } from "react";
import { StatusSinkron } from "../status-sinkron";

type Jejak = { label: string; href?: string };
type Props = { jejak?: readonly Jejak[]; judul: ReactNode; samping?: ReactNode; keterangan?: ReactNode; aksi?: ReactNode; tab?: { daftar: readonly { href: string; label: string }[]; aktif: string } };

/** Pita putih selebar halaman: jejak, judul (+ penanda di sampingnya), keterangan, dan aksi di kanan. */
export function KepalaHalaman({ jejak, judul, samping, keterangan, aksi, tab }: Props) {
  return (
    <header className={`-mx-4 -mt-5 mb-5 border-b border-slate-200 bg-white px-4 lg:-mx-8 lg:-mt-7 lg:mb-6 lg:px-8 ${tab ? "pt-4 pb-0 lg:pt-5" : "py-4 lg:py-5"}`}>
      <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          {jejak && <nav aria-label="Jejak halaman" className="mb-1 text-[11.5px] text-slate-400">
            <ol className="flex flex-wrap items-center gap-1.5">
              {jejak.map(({ label, href }, i) => <li key={label} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden="true">/</span>}
                {href ? <Link className="hover:text-utama-700" href={href}>{label}</Link>
                  : <span className={i === jejak.length - 1 ? "text-slate-600" : ""} aria-current={i === jejak.length - 1 ? "page" : undefined}>{label}</span>}
              </li>)}
            </ol>
          </nav>}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl leading-tight font-bold tracking-tight break-words text-slate-900 sm:text-[22px]">{judul}</h1>
            {samping}
          </div>
          {keterangan && <div className="mt-1 text-[12.5px] text-slate-500">{keterangan}</div>}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="hidden lg:contents"><StatusSinkron /></span>
          {aksi}
        </div>
      </div>
      {tab && <nav aria-label="Bagian halaman" className="mt-4 flex max-w-full gap-5 overflow-x-auto overscroll-contain">
        {tab.daftar.map((t) => <Link key={t.href} href={t.href} aria-current={tab.aktif === t.href ? "page" : undefined}
          className={`flex min-h-10 shrink-0 items-center border-b-2 px-0.5 text-[13px] font-semibold ${tab.aktif === t.href ? "border-utama-700 text-utama-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"}`}>{t.label}</Link>)}
      </nav>}
    </header>
  );
}
