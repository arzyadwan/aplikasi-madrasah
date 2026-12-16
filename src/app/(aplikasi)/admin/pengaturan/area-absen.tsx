"use client";

import { useEffect, useRef, useState } from "react";
import { Tombol } from "@/components/ui";
import { BarisAngka } from "./kartu";

const JARAK_CINCIN = [10, 25, 50, 100, 250, 500, 1000, 2500];
const JARI = 105;

/** Gambar area absen. Skalanya mengikuti jarak, jadi lingkaran selalu muat; cincin putus-putus membantu membaca jarak. */
function Lingkaran({ radius }: { radius: number }) {
  const skala = JARI / radius;
  const jarak = JARAK_CINCIN.find((m) => m * skala > 28) ?? 2500;
  const cincin = Array.from({ length: Math.floor(159 / (jarak * skala)) }, (_, i) => (i + 1) * jarak * skala);
  return (
    <div className="relative min-h-64 flex-1 overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50">
      <svg viewBox="150 0 340 320" className="absolute inset-0 size-full" role="img" aria-label={`Area absen berjarak ${radius} meter dari madrasah`}>
        {cincin.map((r) => <circle key={r} cx="320" cy="160" r={r} fill="none" stroke="#cbd5e1" strokeDasharray="3 4" />)}
        <circle cx="320" cy="160" r={JARI} fill="#005a31" fillOpacity="0.09" stroke="#005a31" strokeWidth="2" />
        <path d={`M320 160H${320 + JARI}`} stroke="#005a31" strokeWidth="1.5" />
        <circle cx="320" cy="160" r="6" fill="#005a31" stroke="#fff" strokeWidth="2" />
        <text x={320 + JARI / 2} y="152" textAnchor="middle" fontSize="14" fontWeight="600" fill="#005a31">{radius.toLocaleString("id-ID")} m</text>
        <text x="320" y="186" textAnchor="middle" fontSize="13" fill="#475569">Madrasah</text>
      </svg>
    </div>
  );
}

export function AreaAbsen({ lat, lng, radius }: { lat: number | null; lng: number | null; radius: number }) {
  const bungkus = useRef<HTMLDivElement>(null);
  const [r, setR] = useState(radius);
  const [pesan, setPesan] = useState("Paling mudah dari HP, saat Anda berdiri di madrasah.");

  // Batal mengembalikan isian lewat reset formulir; gambarnya ikut kembali
  useEffect(() => {
    const form = bungkus.current?.closest("form");
    const kembali = () => setTimeout(() => setR(Number(bungkus.current?.querySelector<HTMLInputElement>("#radiusMeter")?.value) || radius));
    form?.addEventListener("reset", kembali);
    return () => form?.removeEventListener("reset", kembali);
  }, [radius]);

  function cariLokasi() {
    if (!navigator.geolocation) {
      setPesan("Perangkat ini tidak menyediakan lokasi. Isi lintang dan bujur secara manual.");
      return;
    }
    setPesan("Mencari lokasi…");
    navigator.geolocation.getCurrentPosition((p) => {
      for (const [nama, nilai] of [["lat", p.coords.latitude], ["lng", p.coords.longitude]] as const) {
        const e = bungkus.current?.querySelector<HTMLInputElement>(`input[name="${nama}"]`);
        if (!e) continue;
        e.value = nilai.toFixed(6);
        e.dispatchEvent(new Event("input", { bubbles: true })); // kartu perlu tahu isiannya berubah
      }
      setPesan(`Lokasi terisi, ketelitian sekitar ${Math.round(p.coords.accuracy)} meter. Tekan Simpan untuk memakainya.`);
    }, () => setPesan("Lokasi tidak didapat. Aktifkan GPS dan izin lokasi."), { enableHighAccuracy: true, timeout: 20000 });
  }

  return (
    <div ref={bungkus} className="flex flex-1 flex-col gap-4">
      <BarisAngka id="radiusMeter" label="Jarak dari titik madrasah" keterangan="Antara 20 dan 5.000 meter." satuan="meter"
        min={20} max={5000} defaultValue={radius} onInput={(e) => setR(Math.min(Math.max(Number(e.currentTarget.value) || 20, 20), 5000))} />
      <Lingkaran radius={r} />
      <div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[13px] font-medium text-slate-700">Lintang<input name="lat" className="masukan mt-1" inputMode="decimal" defaultValue={lat ?? ""} /></label>
          <label className="text-[13px] font-medium text-slate-700">Bujur<input name="lng" className="masukan mt-1" inputMode="decimal" defaultValue={lng ?? ""} /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <Tombol type="button" varian="garis" className="max-sm:min-h-11" onClick={cariLokasi}>Pakai lokasi saya sekarang</Tombol>
          {lat != null && lng != null && (
            <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-utama-700 hover:underline">Cek di Google Maps</a>
          )}
        </div>
        <p role="status" className="mt-2 text-[12.5px] text-slate-500">{pesan}</p>
      </div>
    </div>
  );
}
