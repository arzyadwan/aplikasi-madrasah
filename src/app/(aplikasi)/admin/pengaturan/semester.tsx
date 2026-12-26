"use client";

import { startTransition, useActionState, useState } from "react";
import type { HasilAksi } from "@/components/form-aksi";
import { Tombol } from "@/components/ui";
import { simpanSemester } from "./aksi";
import { KakiKartu, kelasBadan, kelasKartu, KepalaKartu } from "./kartu";

type Baris = { kunci: "ganjil" | "genap"; label: string; dari: string; sampai: string; berjalan: boolean };

const BAWAAN = { ganjil: "1 Juli sampai 31 Desember", genap: "1 Januari sampai 30 Juni" };
const tanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const tulis = (t: string) => tanggal.format(new Date(`${t}T00:00:00Z`));

/** `diatur` = madrasah pernah mengisi tanggalnya sendiri, jadi ada pilihan kembali ke bawaan. */
export function KartuSemester({ semester, diatur, keterangan }: { semester: Baris[]; diatur: boolean; keterangan: string }) {
  const [ubah, setUbah] = useState(false);
  const [bawaan, setBawaan] = useState(false);
  const [usang, setUsang] = useState<HasilAksi | null>(null); // hasil yang pesannya tidak berlaku lagi
  const [hasil, kirim, menunggu] = useActionState<HasilAksi, FormData>(async (sebelum, data) => {
    const h = await simpanSemester(sebelum, data);
    if (h.ok) setUbah(false);
    return h;
  }, {});
  const tampil = hasil !== usang ? hasil : null;

  return (
    <form id="semester" className={kelasKartu} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => kirim(data));
    }}>
      <KepalaKartu judul="Semester" keterangan="Dipakai untuk kehadiran siswa dan hari sekolah per semester."
        aksi={!ubah && <Tombol type="button" varian="garis" className="shrink-0 max-sm:min-h-11" onClick={() => { setUsang(hasil); setBawaan(false); setUbah(true); }}>Ubah tanggal</Tombol>} />
      <div className={kelasBadan}>
        <div className="divide-y divide-slate-200 rounded-[10px] border border-slate-200 text-sm">
          {semester.map((s) => (
            <div key={s.kunci} className="grid items-center gap-x-3 gap-y-1 p-3.5 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
              <span className="font-semibold text-slate-900">{s.label}</span>
              {ubah && !bawaan ? (
                <span className="flex flex-col gap-1.5 sm:col-span-2 sm:flex-row sm:items-center sm:gap-2.5">
                  <input name={`${s.kunci}Mulai`} type="date" required defaultValue={s.dari} aria-label={`Mulai ${s.label.toLowerCase()}`} className="masukan min-w-0 sm:flex-1" />
                  <span className="text-[12.5px] text-slate-500">sampai</span>
                  <input name={`${s.kunci}Selesai`} type="date" required defaultValue={s.sampai} aria-label={`Selesai ${s.label.toLowerCase()}`} className="masukan min-w-0 sm:flex-1" />
                </span>
              ) : <span>{ubah ? BAWAAN[s.kunci] : `${tulis(s.dari)} sampai ${tulis(s.sampai)}`}</span>}
              {!ubah && s.berjalan && <span className="justify-self-start rounded-md bg-utama-50 px-2 py-0.5 text-xs font-semibold text-utama-700">Berjalan</span>}
            </div>
          ))}
        </div>
        {ubah && diatur ? (
          <label className="flex items-center gap-2.5 text-[13px] text-slate-700">
            <input type="checkbox" name="bawaan" checked={bawaan} onChange={(e) => setBawaan(e.target.checked)} className="size-4 accent-utama-700" />
            Pakai lagi tanggal bawaan
          </label>
        ) : <p className="text-[12.5px] text-slate-500">{keterangan}</p>}
      </div>
      {ubah ? <KakiKartu menunggu={menunggu} tombol="Simpan semester" nada="gagal" pesan={tampil?.pesan} batal={() => { setUsang(hasil); setUbah(false); }} />
        : tampil?.ok && <KakiKartu menunggu={false} tombol={null} nada="beres" pesan={tampil.pesan} />}
    </form>
  );
}
