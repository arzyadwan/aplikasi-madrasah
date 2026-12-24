"use client";

import { useState } from "react";
import { Tombol } from "@/components/ui";

export function TombolSalin({ teks, label, utama = false }: { teks: string; label: string; utama?: boolean }) {
  const [hasil, setHasil] = useState<"" | "ya" | "gagal">("");
  async function salin() {
    try { await navigator.clipboard.writeText(teks); setHasil("ya"); } catch { setHasil("gagal"); }
    setTimeout(() => setHasil(""), 2500);
  }
  return (
    <Tombol type="button" varian={utama ? "utama" : "garis"} onClick={salin}>
      <span aria-live="polite">{hasil === "ya" ? "Tersalin" : hasil === "gagal" ? "Gagal menyalin, blok teksnya" : label}</span>
    </Tombol>
  );
}
