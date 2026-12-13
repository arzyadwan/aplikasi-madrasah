import type { ReactNode } from "react";

const warna = {
  netral: { teks: "text-slate-500", latar: "border-slate-200 bg-slate-100", garis: "border-l-slate-400", bar: "bg-slate-400" },
  hijau: { teks: "text-emerald-700", latar: "border-emerald-200 bg-emerald-50", garis: "border-l-emerald-600", bar: "bg-[#057a55]" },
  kuning: { teks: "text-amber-700", latar: "border-amber-200 bg-amber-50", garis: "border-l-amber-600", bar: "bg-amber-600" },
  merah: { teks: "text-red-600", latar: "border-red-200 bg-red-50", garis: "border-l-red-600", bar: "bg-red-600" },
  biru: { teks: "text-blue-600", latar: "border-blue-200 bg-blue-50", garis: "border-l-blue-600", bar: "bg-blue-600" },
} as const;

export type Nada = keyof typeof warna;
export type InfoLencana = { teks: ReactNode; nada: Nada };
export { warna };

export function Lencana({ children, nada = "netral", kecil = false }: { children: ReactNode; nada?: Nada; kecil?: boolean }) {
  const bentuk = kecil ? "rounded px-1.5" : "rounded-full border px-2";
  return <span className={`inline-flex max-w-full items-center gap-1 py-0.5 text-[11px] font-semibold tabular-nums ${bentuk} ${warna[nada].teks} ${warna[nada].latar}`}>{children}</span>;
}

export function TeksNada({ nada, children }: { nada: Nada; children: ReactNode }) {
  return <span className={`font-medium ${warna[nada].teks}`}>{children}</span>;
}
