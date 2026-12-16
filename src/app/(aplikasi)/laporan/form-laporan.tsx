"use client";

import { TautanTombol, Tombol } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { useEffect, useState } from "react";
import type { LembarPratinjau } from "@/lib/pratinjau-excel";

type Preset = { label: string; dari: string; sampai: string };
type Kelas = { id: string; nama: string; siswa: number };
type Jenis = "siswa" | "guru" | "jurnal";

const JENIS: { nilai: Jenis; label: string; ket: string }[] = [
  { nilai: "siswa", label: "Rekap kehadiran siswa", ket: "Jumlah hadir, sakit, izin, alpa per siswa beserta rekap harian." },
  { nilai: "guru", label: "Rekap kehadiran pegawai", ket: "Kepala, guru, dan operator: hadir, izin, sakit, dinas, cuti, tidak absen, dan jurnal. Untuk honor, buka menu Honor & jam mengajar." },
  { nilai: "jurnal", label: "Jurnal mengajar", ket: "Daftar materi, KD, catatan kelas, kehadiran, dan status diperiksa." },
];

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

const WARNA_KODE: Record<string, string> = { H: "text-emerald-700", S: "text-sky-700", I: "text-violet-700", A: "text-red-700 font-semibold", D: "text-amber-700", "-": "text-red-700 font-semibold" };
type Hasil = { alamat: string; lembar?: LembarPratinjau[]; galat?: string };

/** Baris pertama dari berkas yang akan diunduh, dibuat server dengan kode yang sama dengan unduhannya. */
function Pratinjau({ alamat }: { alamat: string | null }) {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [dipilih, setDipilih] = useState("");
  useEffect(() => {
    if (!alamat) return;
    const batal = new AbortController();
    const jeda = setTimeout(async () => {
      try {
        const r = await fetch(alamat, { signal: batal.signal });
        const d = await r.json();
        setHasil(r.ok ? { alamat, lembar: d.lembar } : { alamat, galat: d.pesan ?? "Pratinjau tidak bisa dibuat." });
      } catch {
        if (!batal.signal.aborted) setHasil({ alamat, galat: "Pratinjau gagal dimuat. Periksa koneksi; berkas tetap bisa dicoba diunduh." });
      }
    }, 250);
    return () => { clearTimeout(jeda); batal.abort(); };
  }, [alamat]);

  const memuat = !!alamat && hasil?.alamat !== alamat;
  const isi = hasil?.lembar?.find((l) => l.nama === dipilih) ?? hasil?.lembar?.[0];
  const pesan = !alamat ? "Lengkapi kelas dan periode untuk melihat pratinjau." : hasil?.galat && !memuat ? hasil.galat : !isi ? "Menyiapkan pratinjau…" : !isi.baris.length ? "Belum ada data pada periode ini." : null;
  return (
    <section aria-busy={memuat} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-200 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">Pratinjau</h2>
        <p role="status" className="text-xs text-slate-500">{memuat ? "Memuat…" : isi && !pesan ? `${isi.baris.length} baris pertama dari ${isi.jumlah}` : ""}</p>
      </div>
      {pesan ? <p className="px-5 py-14 text-center text-[13px] text-slate-500">{pesan}</p> : isi && (
        <div className={`overflow-x-auto transition-opacity ${memuat ? "opacity-50" : ""}`}>
          <table className="w-full border-collapse text-xs">
            <thead><tr className="bg-utama-700 text-white">
              {isi.kolom.map((k, i) => <th key={i} className={`border-r border-white/20 px-2.5 py-2 font-semibold whitespace-nowrap last:border-0 ${k.kiri ? "text-left" : "text-center"}`}>{k.judul}</th>)}
            </tr></thead>
            <tbody>{isi.baris.map((b, i) => (
              <tr key={i} className="border-b border-slate-100 last:border-0">
                {b.map((v, j) => <td key={j} title={v.length > 28 ? v : undefined} className={`max-w-60 truncate border-r border-slate-100 px-2.5 py-2 tabular-nums last:border-0 ${isi.kolom[j].kiri ? "text-left" : "text-center"} ${WARNA_KODE[v] ?? "text-slate-700"}`}>{v}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {!pesan && (hasil?.lembar?.length ?? 0) > 1 && (
        <div role="group" aria-label="Lembar" className="flex gap-1 overflow-x-auto border-t border-slate-200 bg-slate-50 px-3 py-2">
          {hasil!.lembar!.map((l) => (
            <button key={l.nama} type="button" onClick={() => setDipilih(l.nama)} aria-pressed={l === isi}
              className={`min-h-8 shrink-0 rounded-md px-3 text-xs font-medium ${l === isi ? "border border-slate-200 bg-white text-utama-700" : "text-slate-500 hover:text-slate-800"}`}>{l.nama}</button>
          ))}
        </div>
      )}
    </section>
  );
}

export function FormLaporan({ kelas, preset, jumlahPegawai, ringkasan }: {
  kelas: Kelas[]; preset: Preset[]; jumlahPegawai: number;
  ringkasan: { jurnalBulanIni: number; belumDiperiksa: number };
}) {
  const [jenis, setJenis] = useState<Jenis>("siswa");
  const [dari, setDari] = useState(preset[2].dari);
  const [sampai, setSampai] = useState(preset[2].sampai);
  const [kelasId, setKelasId] = useState(kelas[0]?.id ?? "");

  const q = new URLSearchParams({ jenis, dari, sampai });
  if (jenis === "siswa" || (jenis === "jurnal" && kelasId)) q.set("kelas", kelasId);
  const sah = !!dari && !!sampai && dari <= sampai && (jenis !== "siswa" || !!kelasId);
  const presetAktif = preset.find((p) => p.dari === dari && p.sampai === sampai);
  const k = kelas.find((x) => x.id === kelasId);
  const totalSiswa = kelas.reduce((n, x) => n + x.siswa, 0);
  const namaBerkas = jenis === "siswa" ? `rekap-siswa-${(k?.nama ?? "kelas").replace(/\s+/g, "")}-${dari}_${sampai}.xlsx`
    : jenis === "guru" ? `kehadiran-pegawai-${dari}_${sampai}.xlsx` : `jurnal-${dari}_${sampai}.xlsx`;
  const keterangan = { siswa: `${kelas.length} kelas, ${totalSiswa} siswa`, guru: `${jumlahPegawai} pegawai`, jurnal: `${ringkasan.jurnalBulanIni} entri bulan ini` };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="min-w-0 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <Bagian judul="1. Jenis laporan" samping={<span className="text-xs text-slate-400">Pilih salah satu</span>}>
          <div role="radiogroup" aria-label="Jenis laporan" className="grid gap-2">
            {JENIS.map((j) => {
              const aktif = jenis === j.nilai;
              return (
                <button key={j.nilai} type="button" role="radio" aria-checked={aktif} onClick={() => { setJenis(j.nilai); }}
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
            {dari && sampai && dari <= sampai ? `${hari(dari, sampai)} hari, ${fmt(dari)} sampai ${fmt(sampai)}` : "Tanggal awal harus sebelum tanggal akhir."}
          </p>
        </Bagian>

        {jenis !== "guru" && (
          <Bagian judul="3. Filter kelas">
            <label className="text-xs font-medium text-slate-600" htmlFor="kelas">Kelas</label>
            <select id="kelas" className="masukan" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
              {jenis === "jurnal" && <option value="">Semua kelas</option>}
              {kelas.map((x) => <option key={x.id} value={x.id}>{x.nama} ({x.siswa} siswa)</option>)}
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
        <Pratinjau alamat={sah ? `/api/laporan?${q.toString()}&pratinjau=1` : null} />
      </div>
    </div>
  );
}
