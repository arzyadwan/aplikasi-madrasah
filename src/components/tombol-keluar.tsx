"use client";

import { Tombol } from "./ui/tombol";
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
      <Tombol varian="redup" kecil>Keluar</Tombol>
    </form>
  );
}
