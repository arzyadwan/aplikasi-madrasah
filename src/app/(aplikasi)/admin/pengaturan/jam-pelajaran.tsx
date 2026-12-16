"use client";

import { startTransition, useActionState, useState } from "react";
import type { HasilAksi } from "@/components/form-aksi";
import { Tombol } from "@/components/ui";
import { simpanJam } from "./aksi";
import { KakiKartu, kelasBadan, kelasKartu, KepalaKartu } from "./kartu";

type Jam = { mulai: string; selesai: string };

const menit = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const pukul = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const lama = (j: Jam) => (j.mulai && j.selesai ? menit(j.selesai) - menit(j.mulai) : 0);

function jedaSebelum(daftar: Jam[], i: number) {
  const sblm = daftar[i - 1];
  return sblm?.selesai && daftar[i].mulai ? Math.max(menit(daftar[i].mulai) - menit(sblm.selesai), 0) : 0;
}

function jamBerikutnya(daftar: Jam[]): Jam {
  const akhir = daftar.at(-1);
  const mulai = akhir?.selesai ? menit(akhir.selesai) : 7 * 60 + 30;
  const durasi = akhir && lama(akhir) > 0 ? lama(akhir) : 40;
  return { mulai: pukul(mulai), selesai: pukul(Math.min(mulai + durasi, 23 * 60 + 59)) };
}

const BARIS = "grid items-center gap-2 border-t border-slate-100 px-3 first:border-t-0 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:gap-3 sm:px-3.5";
const KOTAK = "masukan min-w-0 px-1 py-1.5 max-sm:text-center sm:max-w-[150px] sm:px-2 max-sm:[&::-webkit-calendar-picker-indicator]:hidden";

export function JamPelajaran({ jam }: { jam: Jam[] }) {
  const [draf, setDraf] = useState<Jam[] | null>(null);
  const [usang, setUsang] = useState<HasilAksi | null>(null); // hasil yang pesannya tidak berlaku lagi
  const [hasil, kirim, menunggu] = useActionState<HasilAksi, FormData>(async (sebelum, data) => {
    const h = await simpanJam(sebelum, data);
    if (h.ok) setDraf(null);
    return h;
  }, {});
  const tampil = hasil !== usang ? hasil : null;
  const daftar = draf ?? jam;
  const istirahat = daftar.filter((_, i) => jedaSebelum(daftar, i) > 0).length;
  const ringkas = daftar.length
    ? `${daftar.length} jam pelajaran${istirahat ? ` dan ${istirahat} kali istirahat` : ""}, pukul ${daftar[0].mulai || "…"} sampai ${daftar.at(-1)!.selesai || "…"}.`
    : "Belum ada jam pelajaran.";

  const buka = () => { setUsang(hasil); setDraf(jam.length ? jam : [jamBerikutnya([])]); };
  const batal = () => { setUsang(hasil); setDraf(null); };
  const ubah = (i: number, kunci: keyof Jam, nilai: string) => setDraf((d) => d && d.map((x, n) => (n === i ? { ...x, [kunci]: nilai } : x)));

  return (
    <form id="jam" className={kelasKartu} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => kirim(data));
    }}>
      <KepalaKartu judul="Jam pelajaran" keterangan={ringkas}
        aksi={!draf && <Tombol type="button" varian="garis" className="shrink-0 max-sm:min-h-11" onClick={buka}>{jam.length ? "Ubah jam" : "Isi jam"}</Tombol>} />
      <div className={kelasBadan}>
        {daftar.length > 0 && <>
          <div aria-hidden="true" className="flex h-8 overflow-hidden rounded-lg bg-amber-100">
            {daftar.map((j, i) => {
              const jeda = jedaSebelum(daftar, i);
              return [
                jeda > 0 && <span key={`jeda-${i}`} style={{ flex: `${jeda} 1 0` }} className="grid min-w-0 place-items-center overflow-hidden text-[11.5px] text-amber-800">{jeda >= 40 && <span className="max-sm:hidden">Istirahat</span>}</span>,
                lama(j) > 0 && <span key={i} style={{ flex: `${lama(j)} 1 0` }} className="grid min-w-0 place-items-center border-r border-white/50 bg-utama-700 text-xs font-semibold text-white last:border-r-0">{i + 1}</span>,
              ];
            })}
          </div>
          <ul className="overflow-hidden rounded-[10px] border border-slate-200 tabular-nums">
            {daftar.map((j, i) => {
              const jeda = jedaSebelum(daftar, i);
              return [
                jeda > 0 && (
                  <li key={`jeda-${i}`} className={`${BARIS} min-h-[34px] grid-cols-[60px_minmax(0,1fr)_auto] bg-amber-50 text-[13px] text-amber-800`}>
                    <span>Istirahat</span><span>{daftar[i - 1].selesai} sampai {j.mulai}</span><span className="text-[12.5px]">{jeda} menit</span>
                  </li>
                ),
                <li key={i} className={`${BARIS} min-h-[42px] text-sm ${draf ? "grid-cols-[52px_minmax(0,1fr)]" : "grid-cols-[60px_minmax(0,1fr)_auto]"}`}>
                  <span className="text-[13.5px] font-semibold text-slate-900">Jam {i + 1}</span>
                  {draf ? (
                    <span className="flex items-center gap-1 py-1 sm:gap-2">
                      <input name="mulai" type="time" required value={j.mulai} onChange={(e) => ubah(i, "mulai", e.target.value)} aria-label={`Mulai jam ke-${i + 1}`} className={KOTAK} />
                      <span className="text-[12.5px] text-slate-500">sampai</span>
                      <input name="selesai" type="time" required value={j.selesai} onChange={(e) => ubah(i, "selesai", e.target.value)} aria-label={`Selesai jam ke-${i + 1}`} className={KOTAK} />
                    </span>
                  ) : <span>{j.mulai} sampai {j.selesai}</span>}
                  <span className={`text-[12.5px] text-slate-500 ${draf ? "max-sm:hidden" : ""}`}>{lama(j) > 0 && `${lama(j)} menit`}</span>
                </li>,
              ];
            })}
          </ul>
        </>}
        {draf && (
          <div className="flex flex-wrap gap-2">
            <Tombol type="button" varian="garis" className="max-sm:min-h-11" onClick={() => setDraf([...draf, jamBerikutnya(draf)])}>Tambah jam</Tombol>
            <Tombol type="button" varian="garis" className="max-sm:min-h-11" disabled={draf.length < 2} onClick={() => setDraf(draf.slice(0, -1))}>Hapus jam terakhir</Tombol>
          </div>
        )}
      </div>
      {draf ? <KakiKartu menunggu={menunggu} tombol="Simpan jam" nada="gagal" pesan={tampil?.pesan} batal={batal} />
        : tampil?.ok && <KakiKartu menunggu={false} tombol={null} nada="beres" pesan={tampil.pesan} />}
    </form>
  );
}
