"use client";

import type { ComponentProps } from "react";

/** <select> yang langsung mengirim formulir GET-nya saat diganti (filter tanpa tombol Terapkan). */
export function PilihOtomatis({ className = "", ...props }: ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()}
    className={`h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 focus:border-utama-500 focus:ring-2 focus:ring-utama-100 focus:outline-none ${className}`} />;
}
