import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function Tabel({ className = "", lengket = false, ...props }: ComponentProps<"table"> & { lengket?: boolean }) {
  return <div className={`max-w-full min-w-0 ${lengket ? "overflow-x-auto lg:overflow-visible" : "overflow-x-auto"}`}>
    <table className={`w-full border-collapse text-left text-[13px] tabular-nums [&_thead_th]:border-b [&_thead_th]:border-slate-200 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-[11px] [&_thead_th]:font-semibold [&_thead_th]:tracking-wider [&_thead_th]:whitespace-nowrap [&_thead_th]:text-slate-500 [&_thead_th]:uppercase [&_tbody_tr]:border-b [&_tbody_tr]:border-slate-100 [&_tbody_tr:last-child]:border-0 [&_tbody_tr:hover]:bg-slate-50/70 [&_td]:px-4 [&_td]:py-3 ${lengket ? "lg:[&_thead_th]:sticky lg:[&_thead_th]:top-0 lg:[&_thead_th]:z-10 lg:[&_thead_th]:bg-white lg:[&_thead_th]:shadow-[inset_0_-1px_0_var(--color-slate-200)]" : ""} ${className}`} {...props} />
  </div>;
}

const NADA_AVATAR = ["bg-emerald-50 text-emerald-700 ring-emerald-100", "bg-amber-50 text-amber-700 ring-amber-100", "bg-sky-50 text-sky-700 ring-sky-100", "bg-rose-50 text-rose-700 ring-rose-100", "bg-slate-100 text-slate-600 ring-slate-200", "bg-indigo-50 text-indigo-700 ring-indigo-100"];
const GELAR = /^(?:(?:Drs|Dra|Dr|Hj|H|Ustzh|Ustz|Ust|Ir|Muh|Moh)\.\s*)+/i;

export function inisialNama(nama: string) {
  return nama.split(",")[0].replace(GELAR, "").trim().split(/\s+/).slice(0, 2).map((k) => k.charAt(0)).join("").toUpperCase();
}

export function Avatar({ nama, besar = false }: { nama: string; besar?: boolean }) {
  const ini = inisialNama(nama);
  const nada = NADA_AVATAR[[...nama].reduce((n, c) => n + c.charCodeAt(0), 0) % NADA_AVATAR.length];
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-semibold ring-1 ${nada} ${besar ? "size-14 text-lg" : "size-8 text-[11.5px]"}`}>{ini}</span>;
}

/** `href` menjadikan namanya tautan ke halaman detail. */
export function NamaAvatar({ nama, keterangan, href }: { nama: string; keterangan?: ReactNode; href?: string }) {
  return <span className="inline-flex min-w-0 items-center gap-3">
    <Avatar nama={nama} />
    <span className="min-w-0 break-words">{href ? <Link href={href} className="font-semibold text-slate-900 hover:text-utama-700 hover:underline">{nama}</Link> : <span className="font-semibold text-slate-900">{nama}</span>}{keterangan && <span className="block text-xs text-slate-500">{keterangan}</span>}</span>
  </span>;
}

export function KosongTenang({ children }: { children: ReactNode }) {
  return <div className="px-4 py-8 text-center text-[13px] text-slate-500">{children}</div>;
}
