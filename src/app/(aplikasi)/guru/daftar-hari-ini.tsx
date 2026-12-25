"use client";

import { KosongTenang, Lencana, Panel } from "@/components/ui";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { simpanCache } from "@/lib/antrean";
import { useAntrean, useCache, useJamKini, useTanggalHariIni } from "@/lib/hooks-klien";
import { jamBuka } from "@/lib/aturan-isi";
import type { DataHariIni } from "@/lib/tipe";

/** Daftar jadwal mengajar hari ini. Data disimpan di HP agar bisa dipakai saat offline. */
export function DaftarHariIni({ data: dataServer, zona }: { data: DataHariIni; zona: string }) {
  const hariIni = useTanggalHariIni(zona);
  const kunciCache = `hari-ini:${dataServer.penggunaId}`;
  const cache = useCache<DataHariIni>(kunciCache);
  const antrean = useAntrean(dataServer.penggunaId);
  const kini = useJamKini(zona);

  // Halaman dari cache offline bisa berisi data lama; pakai salinan terbaru di HP bila lebih baru.
  const data = hariIni && dataServer.tanggal !== hariIni && cache?.data.tanggal === hariIni ? cache.data : dataServer;
  const kedaluwarsa = hariIni !== null && data.tanggal !== hariIni;

  useEffect(() => {
    if (hariIni && dataServer.tanggal === hariIni) simpanCache(kunciCache, dataServer);
  }, [dataServer, hariIni, kunciCache]);

  const menunggu = useMemo(() => {
    const s = new Set<string>();
    for (const x of antrean ?? []) {
      const b = x.body as { jadwalId?: string; tanggal?: string };
      if (!x.galat && x.url === "/api/pertemuan" && b.jadwalId && b.tanggal === data.tanggal) s.add(b.jadwalId);
    }
    return s;
  }, [antrean, data.tanggal]);

  const jadwal = data.jadwal.filter((j) => j.milikSaya);
  const selesai = jadwal.filter((j) => j.pertemuan || menunggu.has(j.id)).length;

  return (
    <section className="space-y-3">
      {kedaluwarsa && (
        <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
          Jadwal ini dari {data.tanggalTeks}. Sambungkan internet lalu muat ulang untuk melihat jadwal hari ini.
        </p>
      )}
      <Panel judul="Jadwal mengajar" jumlah={jadwal.length} keterangan={jadwal.length ? `${selesai} dari ${jadwal.length} sudah diisi` : undefined} tanpaPadding>
      {jadwal.length === 0 && (
        <KosongTenang>{data.libur ? `Hari ini libur: ${data.libur}.` : "Tidak ada jadwal mengajar hari ini."}</KosongTenang>
      )}
      <ul className="divide-y divide-slate-100">
        {jadwal.map((j) => {
          const buka = j.waktu ? jamBuka(j.waktu.slice(0, 5)) : "";
          const belumBuka = kini !== null && data.tanggal === hariIni && kini < buka;
          const status = j.pertemuan ? "terisi" : menunggu.has(j.id) ? "menunggu" : "belum";
          return (
            <li key={j.id}>
              <Link
                href={`/guru/isi?jadwal=${j.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">
                    Jam ke-{j.jamMulai}{j.jamSelesai > j.jamMulai ? `–${j.jamSelesai}` : ""}, {j.waktu.replaceAll(":", ".")}
                  </p>
                  <p className="truncate font-semibold text-slate-900">{j.mapel.nama}</p>
                  <p className="text-sm text-slate-600">Kelas {j.kelas.nama}, {j.siswa.length} siswa</p>
                </div>
                {status === "terisi" && <Lencana nada="hijau">Sudah diisi</Lencana>}
                {status === "menunggu" && <Lencana nada="kuning">Menunggu dikirim</Lencana>}
                {status === "belum" && <Lencana>{belumBuka ? `Bisa diisi ${buka.replace(":", ".")}` : "Isi absen"}</Lencana>}
              </Link>
            </li>
          );
        })}
      </ul>
      </Panel>
    </section>
  );
}
