"use client";

import { startTransition, useActionState, useState } from "react";
import type { HasilAksi } from "@/components/form-aksi";
import { Tombol } from "@/components/ui";
import { aturIstirahat, ISTIRAHAT_MAKS, jedaSebelum, lamaJam as lama, menit, pukul, type Jam } from "@/lib/jam-pelajaran";
import { simpanJam } from "./aksi";
import { KakiKartu, kelasBadan, kelasKartu, KepalaKartu } from "./kartu";

function jamBerikutnya(daftar: Jam[]): Jam {
  const akhir = daftar.at(-1);
  const mulai = akhir?.selesai ? menit(akhir.selesai) : 7 * 60 + 30;
  const durasi = akhir && lama(akhir) > 0 ? lama(akhir) : 40;
  return { mulai: pukul(mulai), selesai: pukul(Math.min(mulai + durasi, 23 * 60 + 59)) };
}

const titik = (jam: string) => jam.replace(":", ".");
const BARIS = "grid items-center gap-2 border-t border-slate-100 px-3 first:border-t-0 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:gap-3 sm:px-3.5";
const KOTAK = "masukan min-w-0 px-1 py-1.5 max-sm:text-center sm:max-w-[150px] sm:px-2 max-sm:[&::-webkit-calendar-picker-indicator]:hidden";

const AKSI = "inline-flex min-h-9 items-center rounded-md px-2 text-[12.5px] font-medium hover:bg-slate-100 sm:min-h-8";

/** Lama istirahat; baru dipakai saat pindah kolom atau Enter supaya jam tidak bergeser di tengah mengetik. */
function IsianIstirahat({ jeda, label, simpan }: { jeda: number; label: string; simpan: (lama: number) => boolean }) {
  const [teks, setTeks] = useState(String(jeda));
  const terapkan = () => {
    const n = Number(teks);
    if (n === jeda) return;
    if (!teks || n < 1 || !simpan(n)) setTeks(String(jeda));
  };
  return (
    <input type="number" inputMode="numeric" min={1} max={ISTIRAHAT_MAKS} value={teks} aria-label={label}
      onChange={(e) => setTeks(e.target.value)} onBlur={terapkan}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); terapkan(); } }}
      className="masukan w-[68px] px-2 py-1.5 text-center" />
  );
}

export function JamPelajaran({ jam }: { jam: Jam[] }) {
  const [draf, setDraf] = useState<Jam[] | null>(null);
  const [galat, setGalat] = useState("");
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

  const buka = () => { setGalat(""); setUsang(hasil); setDraf(jam.length ? jam : [jamBerikutnya([])]); };
  const batal = () => { setGalat(""); setUsang(hasil); setDraf(null); };
  const ubah = (i: number, kunci: keyof Jam, nilai: string) => setDraf((d) => d && d.map((x, n) => (n === i ? { ...x, [kunci]: nilai } : x)));
  const istirahatkan = (i: number, menitBaru: number) => {
    const baru = draf && aturIstirahat(draf, i, menitBaru);
    setGalat(baru ? "" : `Istirahat harus 1 sampai ${ISTIRAHAT_MAKS} menit dan jam terakhir tidak boleh melewati tengah malam.`);
    if (baru) setDraf(baru);
    return !!baru;
  };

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
                jeda > 0 && <span key={`jeda-${i}`} style={{ flex: `${jeda} 1 0` }} className="grid min-w-0 place-items-center overflow-hidden text-xs text-amber-800">{jeda >= 40 && <span className="max-sm:hidden">Istirahat</span>}</span>,
                lama(j) > 0 && <span key={i} style={{ flex: `${lama(j)} 1 0` }} className="grid min-w-0 place-items-center border-r border-white/50 bg-utama-700 text-xs font-semibold text-white last:border-r-0">{i + 1}</span>,
              ];
            })}
          </div>
          <ul className="overflow-hidden rounded-[10px] border border-slate-200 tabular-nums">
            {daftar.map((j, i) => {
              const jeda = jedaSebelum(daftar, i);
              return [
                jeda > 0 && (
                  <li key={`jeda-${i}`} className={`${BARIS} min-h-[34px] bg-amber-50 text-[13px] text-amber-800 ${draf ? "grid-cols-[minmax(0,1fr)_auto] py-1" : "grid-cols-[60px_minmax(0,1fr)_auto]"}`}>
                    <span className={draf ? "max-sm:hidden" : ""}>Istirahat</span>
                    <span>{draf && <span className="block sm:hidden">Istirahat</span>}{titik(daftar[i - 1].selesai)}{draf ? <><span className="sm:hidden">–</span><span className="max-sm:hidden"> sampai </span></> : " sampai "}{titik(j.mulai)}</span>
                    {draf ? (
                      <span className="flex items-center gap-1.5 text-[12.5px]">
                        <IsianIstirahat key={jeda} jeda={jeda} label={`Lama istirahat setelah jam ke-${i}, dalam menit`} simpan={(n) => istirahatkan(i, n)} /> menit
                        <button type="button" className={`${AKSI} text-red-700 hover:bg-red-50`} aria-label={`Hapus istirahat setelah jam ke-${i}`} onClick={() => istirahatkan(i, 0)}>Hapus</button>
                      </span>
                    ) : <span className="text-[12.5px]">{jeda} menit</span>}
                  </li>
                ),
                <li key={i} className={`${BARIS} min-h-[42px] text-sm ${draf ? "max-sm:gap-y-0 grid-cols-[52px_minmax(0,1fr)]" : "grid-cols-[60px_minmax(0,1fr)_auto]"}`}>
                  <span className="text-[13.5px] font-semibold text-slate-900">Jam {i + 1}</span>
                  {draf ? (
                    <span className="flex items-center gap-1 py-1 sm:gap-2">
                      <input name="mulai" type="time" required value={j.mulai} onChange={(e) => ubah(i, "mulai", e.target.value)} aria-label={`Mulai jam ke-${i + 1}`} className={KOTAK} />
                      <span className="text-[12.5px] text-slate-500">sampai</span>
                      <input name="selesai" type="time" required value={j.selesai} onChange={(e) => ubah(i, "selesai", e.target.value)} aria-label={`Selesai jam ke-${i + 1}`} className={KOTAK} />
                    </span>
                  ) : <span>{titik(j.mulai)} sampai {titik(j.selesai)}</span>}
                  <span className={`flex items-center justify-end gap-2 text-[12.5px] text-slate-500 ${draf ? "max-sm:col-span-2 max-sm:empty:hidden" : ""}`}>
                    {draf && i < daftar.length - 1 && lama(j) > 0 && jedaSebelum(daftar, i + 1) === 0 && (
                      <button type="button" className={`${AKSI} text-utama-700`} aria-label={`Tambah istirahat setelah jam ke-${i + 1}`} onClick={() => istirahatkan(i + 1, 15)}>+ Istirahat</button>
                    )}
                    {lama(j) > 0 && <span className={draf ? "max-sm:hidden" : ""}>{lama(j)} menit</span>}
                  </span>
                </li>,
              ];
            })}
          </ul>
        </>}
        {draf && (galat
          ? <p role="alert" className="text-[13px] font-medium text-red-700">{galat}</p>
          : <p className="text-[13px] text-slate-500">Mengubah istirahat menggeser semua jam sesudahnya.</p>)}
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
