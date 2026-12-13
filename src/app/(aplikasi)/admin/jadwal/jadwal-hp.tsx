"use client";

import { FormAksi } from "@/components/form-aksi";
import { useState } from "react";

export type BarisHP =
  | { jenis: "mapel"; id: string; jamMulai: number; jamSelesai: number; mulai: string; selesai: string; nama: string; guru: string }
  | { jenis: "jeda"; mulai: string; selesai: string }
  | { jenis: "kosong"; jamMulai: number; jamSelesai: number; mulai: string; selesai: string };

type HasilAksi = { ok?: boolean; pesan?: string };
type Aksi = (sebelum: HasilAksi, form: FormData) => Promise<HasilAksi>;

type Props = {
  hari: readonly number[];
  namaHari: readonly string[];
  baris: readonly BarisHP[][];
  hariAwal: number;
  hapusJadwal: Aksi;
};

export default function JadwalHP({ hari, namaHari, baris, hariAwal, hapusJadwal }: Props) {
  const [terpilih, pilih] = useState(hariAwal);
  const indeks = hari.indexOf(terpilih);
  const barisHari = baris[indeks] ?? [];

  return (
    <section aria-label="Jadwal versi ponsel" className="min-w-0 space-y-3">
      <div className="min-w-0 overflow-x-auto rounded-xl border border-slate-200 bg-white px-3 py-3">
        <div role="group" aria-label="Pilih hari" className="flex w-max gap-2">
          {hari.map((h) => {
            const aktif = h === terpilih;
            return (
              <button
                key={h}
                type="button"
                aria-pressed={aktif}
                onClick={() => pilih(h)}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  aktif
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {namaHari[h]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        {barisHari.map((r, i) => {
          if (r.jenis === "jeda") {
            return (
              <div key={`jeda-${i}`} className="px-1 py-1 text-[11.5px] text-slate-500 tabular-nums">
                {r.mulai}–{r.selesai} · Istirahat
              </div>
            );
          }

          if (r.jenis === "kosong") {
            return (
              <div
                key={`kosong-${r.jamMulai}`}
                className="flex items-center justify-between rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-[12px] text-slate-400"
              >
                <span className="tabular-nums">Jam {r.jamMulai}{r.jamSelesai !== r.jamMulai ? `–${r.jamSelesai}` : ""}</span>
                <span className="font-medium">Kosong</span>
              </div>
            );
          }

          return (
            <article key={r.id} className="flex min-w-0 gap-3 rounded-lg border border-slate-200 bg-white p-3">
              <div className="w-[92px] shrink-0">
                <p className="text-[12px] font-semibold text-slate-800">Jam {r.jamMulai}{r.jamSelesai !== r.jamMulai ? `–${r.jamSelesai}` : ""}</p>
                <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{r.mulai}–{r.selesai}</p>
              </div>
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-snug font-semibold text-slate-900">{r.nama}</p>
                  <p className="mt-0.5 truncate text-[11.5px] text-slate-500">{r.guru}</p>
                  <p className="mt-1 text-[11px] font-medium text-slate-400">{r.jamSelesai - r.jamMulai + 1} JP</p>
                </div>
                <FormAksi
                  aksi={hapusJadwal}
                  tombol="Hapus"
                  varianTombol="teks"
                  kecil
                  gayaTombol="h-8 px-2.5 text-xs text-red-700! hover:bg-red-50"
                  konfirmasi={`Hapus ${r.nama} ${namaHari[terpilih]} jam ${r.jamMulai}–${r.jamSelesai}?`}
                  className="shrink-0"
                >
                  <input type="hidden" name="id" value={r.id} />
                </FormAksi>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
