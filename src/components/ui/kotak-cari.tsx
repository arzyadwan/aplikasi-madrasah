"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/** Kotak pencarian yang menyaring sendiri sesaat setelah berhenti mengetik. Tanpa JavaScript tetap terkirim lewat Enter. */
export function KotakCari({ nilai, placeholder, tetap = {} }: { nilai: string; placeholder: string; tetap?: Record<string, string> }) {
  const jalur = usePathname(), router = useRouter();
  const ref = useRef<HTMLInputElement>(null), tunda = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [mencari, mulai] = useTransition();
  const lain = Object.entries(tetap).filter(([, v]) => v);

  useEffect(() => () => clearTimeout(tunda.current), []);
  // Alamat berubah dari luar (mis. tautan menu): samakan isinya, asal tidak sedang diketik
  useEffect(() => { if (ref.current && ref.current !== document.activeElement) ref.current.value = nilai; }, [nilai]);

  function cari(jeda: number) {
    clearTimeout(tunda.current);
    tunda.current = setTimeout(() => {
      const q = ref.current?.value.trim() ?? "";
      const alamat = new URLSearchParams([...lain, ...(q ? [["q", q]] : [])]).toString();
      mulai(() => router.replace(alamat ? `${jalur}?${alamat}` : jalur, { scroll: false }));
    }, jeda);
  }

  return (
    <form role="search" className="relative min-w-0 lg:w-72" onSubmit={(e) => { e.preventDefault(); cari(0); }}>
      {lain.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <svg aria-hidden="true" viewBox="0 0 24 24" className={`pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 ${mencari ? "text-utama-600" : "text-slate-400"}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /></svg>
      <input ref={ref} name="q" type="search" defaultValue={nilai} aria-label={placeholder} placeholder={placeholder} autoComplete="off" onChange={() => cari(300)}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-utama-500 focus:ring-2 focus:ring-utama-100 focus:outline-none" />
    </form>
  );
}
