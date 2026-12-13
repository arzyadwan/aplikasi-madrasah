"use client";

import { Tombol } from "@/components/ui";
import { useState } from "react";

/** Isi lintang/bujur dari GPS HP (dipakai operator saat berada di madrasah) */
export function TombolLokasi() {
  const [pesan, setPesan] = useState<string | null>(null);
  return (
    <div>
      <Tombol type="button" varian="garis" onClick={() => {
        if (!navigator.geolocation) {
          setPesan("Perangkat ini tidak menyediakan lokasi. Isi lintang dan bujur secara manual.");
          return;
        }
        setPesan("Mencari lokasi…");
        navigator.geolocation.getCurrentPosition((p) => {
          const lat = document.querySelector<HTMLInputElement>('input[name="lat"]');
          const lng = document.querySelector<HTMLInputElement>('input[name="lng"]');
          if (lat && lng) { lat.value = p.coords.latitude.toFixed(6); lng.value = p.coords.longitude.toFixed(6); }
          setPesan(`Lokasi terisi (akurasi ±${Math.round(p.coords.accuracy)} m). Jangan lupa klik Simpan.`);
        }, () => setPesan("Lokasi tidak didapat. Aktifkan GPS dan izin lokasi."), { enableHighAccuracy: true, timeout: 20000 });
      }}>
        Pakai lokasi saya sekarang
      </Tombol>
      {pesan && <p role="status" className="mt-1 text-xs text-slate-600">{pesan}</p>}
    </div>
  );
}
