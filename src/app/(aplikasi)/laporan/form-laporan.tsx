"use client";

import { TautanTombol, Tombol } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { useState } from "react";

type Preset = { label: string; dari: string; sampai: string };
type Kelas = { id: string; nama: string; siswa: number };
type Jenis = "siswa" | "guru" | "jurnal";

const JENIS: { nilai: Jenis; label: string; ket: string }[] = [
  { nilai: "siswa", label: "Rekap kehadiran siswa", ket: "Jumlah hadir, sakit, izin, alpa per siswa beserta rekap harian." },
  { nilai: "guru", label: "Rekap kehadiran guru", ket: "Hadir, izin, sakit, dinas, tidak absen, luar area, dan rasio jurnal." },
  { nilai: "jurnal", label: "Jurnal mengajar", ket: "Daftar materi, KD, catatan kelas, kehadiran, dan status diperiksa." },
];

// Sama dengan lembar dan kolom yang ditulis src/lib/laporan.ts
const ISI: Record<Jenis, { lembar: string; kolom: string[] }[]> = {
  siswa: [
    { lembar: "Rekap", kolom: ["No", "NIS", "Nama siswa", "Hadir", "Sakit", "Izin", "Alpa", "Total jam", "% Hadir"] },
    { lembar: "Harian", kolom: ["No", "Nama siswa", "Tgl 1", "Tgl 2", "…"] },
  ],
  guru: [
    { lembar: "Rekap", kolom: ["No", "Nama", "Hadir", "Izin", "Sakit", "Dinas", "Tidak absen", "Di luar area", "Jurnal diisi", "Jadwal", "% Jurnal"] },
    { lembar: "Harian", kolom: ["No", "Nama", "Tgl 1", "Tgl 2", "…"] },
  ],
  jurnal: [
    { lembar: "Jurnal", kolom: ["Tanggal", "Jam", "Kelas", "Mata pelajaran", "Guru", "Materi", "KD / tujuan", "Catatan", "H", "S", "I", "A", "Diperiksa", "Catatan kepala"] },
  ],
};

const fmt = (s: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));
const hari = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;

function Bagian({ judul, samping, children }: { judul: string; samping?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-3 px-5 py-5">
      <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-slate-900">{judul}</h2>{samping}</div>
      {children}
    </div>
  );
}

export function FormLaporan({ kelas, preset, jumlahGuru, ringkasan }: {
  kelas: Kelas[]; preset: Preset[]; jumlahGuru: number;
  ringkasan: { jurnalBulanIni: number; belumDiperiksa: number };
}) {
  const [jenis, setJenis] = useState<Jenis>("siswa");
  const [dari, setDari] = useState(preset[2].dari);
  const [sampai, setSampai] = useState(preset[2].sampai);
  const [kelasId, setKelasId] = useState(kelas[0]?.id ?? "");
  const [lembar, setLembar] = useState(0);

  const q = new URLSearchParams({ jenis, dari, sampai });
  if (jenis === "siswa" || (jenis === "jurnal" && kelasId)) q.set("kelas", kelasId);
  const sah = !!dari && !!sampai && dari <= sampai && (jenis !== "siswa" || !!kelasId);
  const presetAktif = preset.find((p) => p.dari === dari && p.sampai === sampai);
  const k = kelas.find((x) => x.id === kelasId);
  const totalSiswa = kelas.reduce((n, x) => n + x.siswa, 0);
  const namaBerkas = jenis === "siswa" ? `rekap-siswa-${(k?.nama ?? "kelas").replace(/\s+/g, "")}-${dari}_${sampai}.xlsx`
    : jenis === "guru" ? `rekap-guru-${dari}_${sampai}.xlsx` : `jurnal-${dari}_${sampai}.xlsx`;
  const isi = ISI[jenis][Math.min(lembar, ISI[jenis].length - 1)];
  const keterangan = { siswa: `${kelas.length} kelas · ${totalSiswa} siswa`, guru: `${jumlahGuru} guru`, jurnal: `${ringkasan.jurnalBulanIni} entri bulan ini` };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="min-w-0 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <Bagian judul="1. Jenis laporan" samping={<span className="text-xs text-slate-400">Pilih salah satu</span>}>
          <div role="radiogroup" aria-label="Jenis laporan" className="grid gap-2">
            {JENIS.map((j) => {
              const aktif = jenis === j.nilai;
              return (
                <button key={j.nilai} type="button" role="radio" aria-checked={aktif} onClick={() => { setJenis(j.nilai); setLembar(0); }}
                  className={`flex gap-3 rounded-xl border p-3.5 text-left transition-colors ${aktif ? "border-utama-700 bg-utama-50/60 ring-1 ring-utama-700" : "border-slate-200 hover:border-slate-300"}`}>
                  <span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${aktif ? "border-utama-700" : "border-slate-300"}`}>{aktif && <span className="size-2 rounded-full bg-utama-700" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2"><span className="text-[13px] font-semibold text-slate-900">{j.label}</span><span className="text-[11.5px] text-slate-500">{keterangan[j.nilai]}</span></span>
                    <span className="mt-0.5 block text-xs text-slate-500">{j.ket}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Bagian>

        <Bagian judul="2. Periode waktu" samping={!presetAktif && <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Kustom</span>}>
          <div className="flex flex-wrap gap-1.5">
            {preset.map((p) => {
              const aktif = presetAktif === p;
              return <button key={p.label} type="button" aria-pressed={aktif} onClick={() => { setDari(p.dari); setSampai(p.sampai); }}
                className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors ${aktif ? "border-utama-700 bg-utama-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}>{p.label}</button>;
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600">Dari<input type="date" className="masukan mt-1" value={dari} onChange={(e) => setDari(e.target.value)} /></label>
            <label className="text-xs font-medium text-slate-600">Sampai<input type="date" className="masukan mt-1" value={sampai} onChange={(e) => setSampai(e.target.value)} /></label>
          </div>
          <p className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Ikon nama="jadwal" className="size-4 text-slate-400" />
            {dari && sampai && dari <= sampai ? `${hari(dari, sampai)} hari · ${fmt(dari)} – ${fmt(sampai)}` : "Tanggal awal harus sebelum tanggal akhir."}
          </p>
        </Bagian>

        {jenis !== "guru" && (
          <Bagian judul="3. Filter kelas">
            <label className="text-xs font-medium text-slate-600" htmlFor="kelas">Kelas</label>
            <select id="kelas" className="masukan" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
              {jenis === "jurnal" && <option value="">Semua kelas</option>}
              {kelas.map((x) => <option key={x.id} value={x.id}>{x.nama} · {x.siswa} siswa</option>)}
            </select>
          </Bagian>
        )}

        <div className="space-y-3 bg-slate-50/60 px-5 py-4">
          <p className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <Ikon nama="dokumen" className="size-4 shrink-0 text-emerald-700" /><span className="truncate font-mono">{namaBerkas}</span>
          </p>
          {sah ? (
            <TautanTombol href={`/api/laporan?${q.toString()}`} download prefetch={false} className="h-11 w-full"><Ikon nama="laporan" /> Unduh Excel</TautanTombol>
          ) : (
            <Tombol disabled className="h-11 w-full"><Ikon nama="laporan" /> Unduh Excel</Tombol>
          )}
        </div>
      </section>

      <div className="grid min-w-0 gap-4">
        {ringkasan.belumDiperiksa > 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
            <b>Data bulan ini belum final.</b> Masih ada {ringkasan.belumDiperiksa} jurnal menunggu pemeriksaan kepala madrasah.
          </p>
        )}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            ["Kelas", kelas.length, "kelas"], ["Siswa aktif", totalSiswa, "siswa"],
            ["Guru aktif", jumlahGuru, "guru"], ["Jurnal bulan ini", ringkasan.jurnalBulanIni, "entri"],
          ] as const).map(([l, n, s]) => (
            <div key={l} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <dt className="text-xs text-slate-500">{l}</dt>
              <dd className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">{n} <span className="text-xs font-normal text-slate-400">{s}</span></dd>
            </div>
          ))}
        </dl>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Isi berkas</h2>
            <p className="text-xs text-slate-500">Lembar dan kolom yang akan ada di berkas Excel.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50">
                  <th className="w-10 border-r border-b border-slate-200 px-2 py-2" />
                  {isi.kolom.map((c, i) => <th key={c} className="border-r border-b border-slate-200 px-2.5 py-2 text-center font-normal text-slate-400">{String.fromCharCode(65 + i)}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-r border-b border-slate-200 bg-slate-50 px-2 py-2 text-center text-slate-400">1</td>
                  {isi.kolom.map((c) => <td key={c} className="border-r border-b border-slate-200 px-2.5 py-2 font-semibold whitespace-nowrap text-slate-800">{c}</td>)}
                </tr>
                {[2, 3].map((r) => (
                  <tr key={r}>
                    <td className="border-r border-b border-slate-100 bg-slate-50 px-2 py-2 text-center text-slate-400">{r}</td>
                    {isi.kolom.map((c) => <td key={c} className="border-r border-b border-slate-100 px-2.5 py-2"><span className="block h-2 rounded bg-slate-100" /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-1 border-t border-slate-200 bg-slate-50 px-3 py-2">
            {ISI[jenis].map((s, i) => (
              <button key={s.lembar} type="button" onClick={() => setLembar(i)} aria-pressed={i === lembar}
                className={`rounded-md px-3 py-1 text-xs font-medium ${i === lembar ? "border border-slate-200 bg-white text-utama-700" : "text-slate-500 hover:text-slate-800"}`}>{s.lembar}</button>
            ))}
            <span className="ml-auto text-[11.5px] text-slate-400">{isi.kolom.length} kolom</span>
          </div>
        </section>
      </div>
    </div>
  );
}
