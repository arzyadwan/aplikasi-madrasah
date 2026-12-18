"use client";

import { Ikon } from "./ikon";
import { bacaAntrean } from "@/lib/antrean";

/** Isian tertunda tetap tersedia saat pemiliknya masuk kembali. */
export function TombolKeluar({ aksi, penggunaId }: { aksi: () => Promise<void>; penggunaId: string }) {
  return (
    <form action={aksi} onSubmit={(e) => {
      const n = bacaAntrean(penggunaId).length;
      if (n > 0 && !confirm(`Ada ${n} isian belum terkirim. Masuk kembali dengan akun ini untuk melanjutkan pengiriman. Tetap keluar?`)) {
        e.preventDefault();
        return;
      }
      Object.keys(localStorage).filter((k) => k.startsWith("cache_")).forEach((k) => localStorage.removeItem(k));
      navigator.serviceWorker?.controller?.postMessage("hapus-cache");
    }}>
      <button type="submit" aria-label="Keluar" title="Keluar"
        className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700">
        <Ikon nama="keluar" className="size-4" />
      </button>
    </form>
  );
}
