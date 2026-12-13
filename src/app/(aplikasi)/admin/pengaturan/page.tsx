import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormAksi } from "@/components/form-aksi";
import { simpanJam, simpanPengaturan, simpanSemester } from "./aksi";
import { TombolLokasi } from "./tombol-lokasi";
import { KendaliBatas, KendaliRadius } from "./kendali";
import { aturDariPengaturan, mingguEfektif } from "@/lib/jam-mengajar";

export const metadata: Metadata = { title: "Pengaturan" };

const menit = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

function Bagian({ id, judul, keterangan, children }: { id: string; judul: string; keterangan: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">{judul}</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">{keterangan}</p>
      </div>
      <div className="space-y-5 p-5">{children}</div>
    </section>
  );
}

export default async function HalamanPengaturan() {
  await wajibLogin(["ADMIN"]);
  const [p, jam] = await Promise.all([
    db.pengaturan.findUnique({ where: { id: 1 } }),
    db.jamPelajaran.findMany({ orderBy: { jamKe: "asc" } }),
  ]);
  const atur = aturDariPengaturan(p);
  const baris = [...jam, ...Array.from({ length: 2 }, (_, i) => ({ jamKe: jam.length + i + 1, mulai: "", selesai: "" }))];
  const awal = jam[0] ? menit(jam[0].mulai) : 0;
  const akhir = jam.at(-1) ? menit(jam.at(-1)!.selesai) : 0;
  const rentang = Math.max(akhir - awal, 1);
  const belajar = jam.reduce((n, j) => n + menit(j.selesai) - menit(j.mulai), 0);
  const jeda = jam.filter((j, i) => i > 0 && menit(j.mulai) > menit(jam[i - 1].selesai)).length;
  const kisaran = jam.length ? `${jam[0].mulai}–${jam.at(-1)!.selesai}` : "Belum diatur";

  const nav = [
    ["sec-identitas", "Identitas madrasah"], ["sec-lokasi", "Lokasi & radius"],
    ["sec-kebijakan", "Kebijakan absensi"], ["sec-jam", "Jam pelajaran"],
    ["sec-semester", "Tahun ajaran"],
  ];

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Lainnya" }, { label: "Pengaturan" }]} judul="Pengaturan"
        keterangan="Identitas madrasah, kebijakan absensi, dan jam pelajaran." />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[216px_minmax(0,920px)]">
        <aside className="min-w-0 space-y-4 xl:sticky xl:top-6">
          <nav aria-label="Navigasi pengaturan" className="flex gap-1 overflow-x-auto xl:flex-col">
            {nav.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-white hover:text-slate-900">
                {label}{id === "sec-jam" && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">{jam.length} jam</span>}
              </a>
            ))}
          </nav>
          <div className="hidden rounded-xl border border-slate-200 bg-white p-4 xl:block">
            <p className="mb-3 text-xs font-semibold text-slate-900">Ringkasan aktif</p>
            <dl className="space-y-2 text-xs">
              {[
                ["Radius", `${p?.radiusMeter ?? 150} m`], ["Luar area", p?.tolakLuarRadius ? "Ditolak" : "Ditandai"],
                ["Offline", `${p?.batasSinkronJam ?? 72} jam`], ["Jam belajar", kisaran],
                ["Tahun ajaran", atur.ganjilMulai && atur.genapSelesai ? `${atur.ganjilMulai.slice(0, 4)}/${Number(atur.ganjilMulai.slice(0, 4)) + 1}` : "Bawaan"],
              ].map(([l, n]) => <div key={l} className="flex justify-between gap-2"><dt className="text-slate-500">{l}</dt><dd className="font-mono font-semibold text-slate-900">{n}</dd></div>)}
            </dl>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <FormAksi aksi={simpanPengaturan} tombol="Simpan pengaturan" className="space-y-5" gayaTombol="h-10">
            <Bagian id="sec-identitas" judul="Identitas madrasah" keterangan="Ditampilkan di sidebar aplikasi dan kop laporan Excel.">
              <label className="block text-[13px] font-medium text-slate-700">Nama madrasah <span className="text-red-600">*</span>
                <input name="namaMadrasah" className="masukan mt-1" defaultValue={p?.namaMadrasah} required /></label>
              <label className="block text-[13px] font-medium text-slate-700">Alamat lengkap
                <textarea name="alamat" rows={2} className="masukan mt-1" defaultValue={p?.alamat ?? ""} /></label>
              {p && (
                <div className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-slate-400">Kop laporan tersimpan</p>
                    <p className="truncate font-display text-sm font-bold text-slate-900">{p.namaMadrasah}</p>
                    {p.alamat && <p className="truncate text-xs text-slate-500">{p.alamat}</p>}
                  </div>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Kop Excel</span>
                </div>
              )}
            </Bagian>

            <Bagian id="sec-lokasi" judul="Lokasi & radius absensi" keterangan="Titik GPS madrasah dan radius toleransi untuk memeriksa kehadiran guru.">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-700">Titik koordinat madrasah</span>
                  {p?.lat != null && p.lng != null && (
                    <a href={`https://www.google.com/maps?q=${p.lat},${p.lng}`} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-utama-700 hover:underline">Cek di Google Maps ↗</a>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-600">Lintang (latitude)<input name="lat" className="masukan mt-1 font-mono" inputMode="decimal" defaultValue={p?.lat ?? ""} placeholder="-4.0…" /></label>
                  <label className="text-xs font-medium text-slate-600">Bujur (longitude)<input name="lng" className="masukan mt-1 font-mono" inputMode="decimal" defaultValue={p?.lng ?? ""} placeholder="122.0…" /></label>
                </div>
                <TombolLokasi />
                <p className="text-xs text-slate-500">Cara termudah: buka halaman ini dari HP saat berada di halaman madrasah, lalu tekan tombol di atas.</p>
              </div>
              <div className="border-t border-slate-100 pt-5"><KendaliRadius awal={p?.radiusMeter ?? 150} /></div>
            </Bagian>

            <Bagian id="sec-kebijakan" judul="Kebijakan absensi & sinkronisasi offline" keterangan="Respons sistem saat guru absen di luar radius, dan batas kirim data offline.">
              <fieldset>
                <legend className="mb-2 text-[13px] font-medium text-slate-700">Kebijakan absen di luar radius</legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[
                    ["", "Terima & tandai “di luar area”", "Absen tetap tercatat dengan penanda agar kepala madrasah dapat memeriksa keterangannya.", !p?.tolakLuarRadius],
                    ["on", "Tolak absen otomatis", "Guru tidak bisa mengirim absen hadir bila posisi GPS di luar radius.", !!p?.tolakLuarRadius],
                  ].map(([nilai, judul, ket, pilih]) => (
                    <label key={String(nilai)} className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3.5 transition-colors hover:border-slate-300 has-[:checked]:border-utama-700 has-[:checked]:bg-utama-50/60 has-[:checked]:ring-1 has-[:checked]:ring-utama-700">
                      <input type="radio" name="tolakLuarRadius" value={String(nilai)} defaultChecked={!!pilih} className="mt-0.5 accent-utama-700" />
                      <span><span className="block text-[13px] font-semibold text-slate-900">{judul}</span><span className="mt-0.5 block text-xs text-slate-500">{ket}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="border-t border-slate-100 pt-5"><KendaliBatas awal={p?.batasSinkronJam ?? 72} /></div>
            </Bagian>
          </FormAksi>

          <section id="sec-jam" className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Jam pelajaran</h2>
              <p className="mt-0.5 text-[13px] text-slate-500">{jam.length ? `${jam.length} jam · ${belajar} menit belajar · ${jeda} jeda istirahat · ${kisaran}` : "Belum ada jam pelajaran."}</p>
            </div>
            <div className="space-y-5 p-5">
              {jam.length > 0 && (
                <div>
                  <p className="mb-1.5 flex justify-between text-[11.5px] text-slate-500"><span>Linimasa harian</span><span className="font-mono">{kisaran}</span></p>
                  <div className="relative h-7 overflow-hidden rounded-md bg-amber-100">
                    {jam.map((j) => (
                      <span key={j.jamKe} title={`Jam ${j.jamKe} · ${j.mulai}–${j.selesai}`}
                        className="absolute inset-y-0 grid place-items-center border-x border-white/60 bg-utama-700 text-[10px] font-semibold text-white"
                        style={{ left: `${((menit(j.mulai) - awal) / rentang) * 100}%`, width: `${((menit(j.selesai) - menit(j.mulai)) / rentang) * 100}%` }}>{j.jamKe}</span>
                    ))}
                  </div>
                  <p className="mt-2 flex gap-4 text-[11.5px] text-slate-500">
                    <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-utama-700" />Jam pelajaran</span>
                    <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-amber-100 ring-1 ring-amber-200" />Jeda / istirahat</span>
                  </p>
                </div>
              )}
              <FormAksi aksi={simpanJam} tombol="Simpan jam pelajaran" className="space-y-3">
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)_4.5rem] sm:gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11.5px] font-medium text-slate-500">
                    <span>Jam ke</span><span>Mulai</span><span>Selesai</span><span className="hidden text-right sm:block">Durasi</span>
                  </div>
                  {baris.map((j, i) => {
                    const sblm = baris[i - 1];
                    const adaJeda = sblm?.selesai && j.mulai && menit(j.mulai) > menit(sblm.selesai);
                    const dur = j.mulai && j.selesai ? menit(j.selesai) - menit(j.mulai) : null;
                    return [
                      adaJeda && (
                        <div key={`jeda-${j.jamKe}`} className="border-b border-slate-100 bg-amber-50/70 px-3 py-1.5 text-[11.5px] text-amber-800">
                          Istirahat {sblm.selesai}–{j.mulai} · {menit(j.mulai) - menit(sblm.selesai)} menit
                        </div>
                      ),
                      <div key={j.jamKe} className={`grid grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)_4.5rem] sm:gap-3 border-b border-slate-100 px-3 py-2 last:border-0 ${j.mulai ? "" : "bg-slate-50/50"}`}>
                        <span className="text-[13px] font-semibold text-slate-900">{j.mulai ? `Jam ${j.jamKe}` : <span className="font-normal text-slate-400">Baru</span>}</span>
                        <input name="mulai" type="time" className="masukan h-9 min-w-0 px-2" defaultValue={j.mulai} aria-label={`Mulai jam ke-${j.jamKe}`} />
                        <input name="selesai" type="time" className="masukan h-9 min-w-0 px-2" defaultValue={j.selesai} aria-label={`Selesai jam ke-${j.jamKe}`} />
                        <span className="hidden text-right font-mono text-xs text-slate-500 sm:block">{dur != null ? `${dur} mnt` : "–"}</span>
                      </div>,
                    ];
                  })}
                </div>
                <p className="text-xs text-slate-500">Isi baris “Baru” untuk menambah jam. Kosongkan baris terakhir untuk mengurangi jam.</p>
              </FormAksi>
            </div>
          </section>

          <section id="sec-semester" className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Tahun ajaran & semester</h2>
              <p className="mt-0.5 text-[13px] text-slate-500">Rentang semester untuk menghitung jam mengajar guru. Kosongkan untuk memakai bawaan Juli–Desember dan Januari–Juni.</p>
            </div>
            <div className="p-5">
              <FormAksi aksi={simpanSemester} tombol="Simpan tahun ajaran" className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <fieldset className="space-y-3">
                    <legend className="text-[13px] font-semibold text-slate-700">Semester ganjil</legend>
                    <label className="block text-xs font-medium text-slate-600">Mulai<input name="ganjilMulai" type="date" className="masukan mt-1" defaultValue={atur.ganjilMulai ?? ""} /></label>
                    <label className="block text-xs font-medium text-slate-600">Selesai<input name="ganjilSelesai" type="date" className="masukan mt-1" defaultValue={atur.ganjilSelesai ?? ""} /></label>
                  </fieldset>
                  <fieldset className="space-y-3">
                    <legend className="text-[13px] font-semibold text-slate-700">Semester genap</legend>
                    <label className="block text-xs font-medium text-slate-600">Mulai<input name="genapMulai" type="date" className="masukan mt-1" defaultValue={atur.genapMulai ?? ""} /></label>
                    <label className="block text-xs font-medium text-slate-600">Selesai<input name="genapSelesai" type="date" className="masukan mt-1" defaultValue={atur.genapSelesai ?? ""} /></label>
                  </fieldset>
                </div>
                <label className="block max-w-sm text-[13px] font-medium text-slate-700">Kuota jam mengajar
                  <span className="mt-1 flex items-center gap-2"><input name="kuotaJpPerMinggu" type="number" min="1" max="60" step="1" className="masukan w-full" defaultValue={atur.kuota} /><span className="shrink-0 text-xs text-slate-500">JP / pekan</span></span>
                </label>
                {atur.ganjilMulai && atur.ganjilSelesai && atur.genapMulai && atur.genapSelesai && (
                  <p className="text-xs text-slate-500">Ganjil: {mingguEfektif(atur.ganjilMulai, atur.ganjilSelesai)} pekan efektif · Genap: {mingguEfektif(atur.genapMulai, atur.genapSelesai)} pekan efektif</p>
                )}
              </FormAksi>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
