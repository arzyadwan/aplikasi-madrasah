import Link from "next/link";
import type { ComponentProps } from "react";

const varianKelas = {
  utama: "bg-utama-700 text-white hover:bg-utama-800",
  garis: "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
  bahaya: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  teks: "text-utama-700 hover:bg-utama-50",
  redup: "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
} as const;

export type VarianTombol = keyof typeof varianKelas;

/** `kecil` dipakai untuk aksi di baris tabel (Ubah, Hapus). */
export function kelasTombol(varian: VarianTombol, tambahan = "", kecil = false) {
  const ukuran = kecil ? "h-8 px-3 text-xs" : "min-h-9 px-3.5 py-1.5 text-[13px]";
  return `inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${ukuran} ${varianKelas[varian]} ${tambahan}`;
}

type Tambahan = { varian?: VarianTombol; kecil?: boolean };

export function Tombol({ varian = "utama", kecil, className, ...props }: ComponentProps<"button"> & Tambahan) {
  return <button className={kelasTombol(varian, className, kecil)} {...props} />;
}

export function TautanTombol({ varian = "utama", kecil, className, ...props }: ComponentProps<typeof Link> & Tambahan) {
  return <Link className={kelasTombol(varian, className, kecil)} {...props} />;
}
