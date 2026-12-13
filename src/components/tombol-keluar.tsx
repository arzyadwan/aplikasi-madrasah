"use client";

import { Ikon } from "./ikon";
import { bacaAntrean } from "@/lib/antrean";

/** Keluar: hapus salinan data di HP agar tidak terlihat oleh pengguna berikutnya. */
export function TombolKeluar({ aksi }: { aksi: () => Promise<void> }) {
  return (
    <form action={aksi} onSubmit={(e) => {
      const n = bacaAntrean().length;
      if (n > 0 && !confirm(`Ada ${n} data yang belum terkirim. Jika keluar sekarang, data itu akan terhapus dari HP. Tetap keluar?`)) {
        e.preventDefault();
        return;
      }
      Object.keys(localStorage).filter((k) => k.startsWith("cache_") || k.startsWith("antrean_")).forEach((k) => localStorage.removeItem(k));
      navigator.serviceWorker?.controller?.postMessage("hapus-cache");
    }}>
      <button type="submit" aria-label="Keluar" title="Keluar"
        className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700">
        <Ikon nama="keluar" className="size-4" />
      </button>
    </form>
  );
}
