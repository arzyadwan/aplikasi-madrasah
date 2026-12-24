import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@prisma/client";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { TandaLibur } from "@/components/tanda-libur";
import { hitungStatus, semuaJadwalTanggal } from "@/lib/data-guru";
import { tanpaGelar } from "@/lib/data-beranda";
import { formatTanggal, jamLokal, keDbDate, tanggalLokal, validTanggal } from "@/lib/waktu";
import { ChipFilter, DeretChip, KepalaHalaman, KosongTenang, Lencana, PemilihTanggal, Tombol } from "@/components/ui";
import { PilihOtomatis } from "@/components/ui/pilih-otomatis";
import { batalPeriksa, tandaiDiperiksa } from "./aksi";
import { singkatMapel } from "@/lib/mapel-pengganti";

export const metadata: Metadata = { title: "Jurnal Mengajar" };

const STATUS = ["", "belum", "sudah", "pengganti", "catatan", "kosong"] as const;

const titik = (jam: string) => jam.replace(":", ".");
const jamPel = (x: { jamMulai: number; jamSelesai: number }) => x.jamMulai === x.jamSelesai ? `Jam ${x.jamMulai}` : `Jam ${x.jamMulai}–${x.jamSelesai}`;

export default async function HalamanJurnal({ searchParams }: PageProps<"/kepala/jurnal">) {
  const u = await wajibLogin(["KEPALA", "ADMIN"]);
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const tanggal = validTanggal(sp.tanggal) ? sp.tanggal : hariIni;
  const kelasId = typeof sp.kelas === "string" ? sp.kelas : "";
  const guruId = typeof sp.guru === "string" ? sp.guru : "";
  const status = STATUS.find((s) => s === sp.status) ?? "";

  const where: Prisma.PertemuanWhereInput = { tanggal: keDbDate(tanggal) };
  if (kelasId) where.kelasId = kelasId;
  if (guruId) where.guruId = guruId;

  const [semua, kelas, guru, jam, jadwalHari] = await Promise.all([
    db.pertemuan.findMany({
      where,
      include: {
        kelas: { select: { nama: true } },
        mapel: { select: { nama: true } },
        guru: { select: { nama: true } },
        jadwal: { select: { mapelId: true, mapel: { select: { nama: true } }, guru: { select: { nama: true } } } },
        diperiksaOleh: { select: { nama: true } },
        absensi: { select: { status: true, keterangan: true, siswa: { select: { nama: true } } } },
      },
      orderBy: [{ jamMulai: "asc" }, { kelas: { tingkat: "asc" } }, { kelas: { nama: "asc" } }],
    }),
    db.kelas.findMany({ select: { id: true, nama: true }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
    db.pengguna.findMany({ where: { peran: { in: ["GURU", "KEPALA"] } }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    db.jamPelajaran.findMany({ orderBy: { jamKe: "asc" } }),
    semuaJadwalTanggal(tanggal, { ...(kelasId && { kelasId }), ...(guruId && { guruId }) }),
  ]);
  const kepala = u.peran === "KEPALA";
  const kolomJurnal = kepala
    ? "lg:grid-cols-[5.5rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)_auto]"
    : "lg:grid-cols-[5.5rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)_10.5rem]";
  const mulai = (k: number) => jam.find((x) => x.jamKe === k)?.mulai ?? "";
  const selesai = (k: number) => jam.find((x) => x.jamKe === k)?.selesai ?? "";
  const sekarang = tanggal === hariIni ? jamLokal() : tanggal < hariIni ? "99:99" : "00:00";
  const kosong = jadwalHari.filter((j) => !j.pertemuan && (selesai(j.jamSelesai) || "99:99") <= sekarang);

  const sudah = semua.filter((p) => p.diperiksaPada);
  const belum = semua.filter((p) => !p.diperiksaPada);
  const jumlah = { "": semua.length, belum: belum.length, sudah: sudah.length, pengganti: semua.filter((p) => p.pengganti).length, catatan: semua.filter((p) => p.catatan).length, kosong: kosong.length };
  const daftar = status === "kosong" ? [] : semua.filter((p) =>
    status === "belum" ? !p.diperiksaPada : status === "sudah" ? !!p.diperiksaPada : status === "pengganti" ? p.pengganti : status === "catatan" ? !!p.catatan : true);
  const kosongTampil = status === "" || status === "kosong" ? kosong : [];

  const blok = [...new Set([...daftar.map((p) => p.jamMulai), ...kosongTampil.map((j) => j.jamMulai)])].sort((a, b) => a - b);
  const alamat = (s: string) => `/kepala/jurnal?${new URLSearchParams({ tanggal, ...(kelasId && { kelas: kelasId }), ...(guruId && { guru: guruId }), ...(s && { status: s }) })}`;

  return (
    <div className="min-w-0 space-y-4">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Jurnal mengajar" }]} judul="Jurnal mengajar" samping={<TandaLibur tanggal={tanggal} />}
        keterangan={`${formatTanggal(tanggal)}. ${semua.length ? `${sudah.length} dari ${semua.length} jurnal sudah diperiksa${kepala ? "" : " kepala madrasah"}.` : "Belum ada jurnal yang diisi."}`}
        aksi={<>
          <Suspense><PemilihTanggal nilai={tanggal} maks={hariIni} hariIni={hariIni} /></Suspense>
          {kepala && belum.length > 0 && (
            <form action={tandaiDiperiksa}>
              {belum.map((p) => <input key={p.id} type="hidden" name="id" value={p.id} />)}
              <Tombol>Periksa cepat ({belum.length})</Tombol>
            </form>
          )}
        </>} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <DeretChip label="Status jurnal">
          {([["", "Semua"], ["kosong", "Belum diisi"], ["pengganti", "Guru pengganti"], ["catatan", "Ada catatan"], ["belum", kepala ? "Belum diperiksa" : "Menunggu kepala"], ["sudah", "Sudah diperiksa"]] as const).map(([s, label]) => (
            <ChipFilter key={s} href={alamat(s)} aktif={status === s} jumlah={jumlah[s]}>
              {s === "belum" && kepala && <span className="size-1.5 rounded-full bg-amber-500" />}{s === "sudah" && <span className="size-1.5 rounded-full bg-emerald-600" />}{s === "kosong" && <span className="size-1.5 rounded-full bg-red-600" />}{label}
            </ChipFilter>
          ))}
        </DeretChip>

        <form className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <input type="hidden" name="tanggal" value={tanggal} />
          {status && <input type="hidden" name="status" value={status} />}
          <PilihOtomatis className="w-full sm:w-auto" name="kelas" defaultValue={kelasId} aria-label="Filter kelas">
            <option value="">Semua kelas</option>
            {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </PilihOtomatis>
          <PilihOtomatis className="w-full sm:w-auto" name="guru" defaultValue={guruId} aria-label="Filter guru">
            <option value="">Semua guru</option>
            {guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
          </PilihOtomatis>
          <noscript><Tombol varian="garis" kecil>Terapkan</Tombol></noscript>
        </form>
      </div>

      {!blok.length && <div className="rounded-xl border border-slate-200 bg-white"><KosongTenang>Tidak ada jurnal untuk filter ini.</KosongTenang></div>}

      {blok.length > 0 && <div className="divide-y divide-slate-200 overflow-clip rounded-xl border border-slate-200 bg-white">
      <div className={`hidden px-4 py-2.5 text-xs font-semibold text-slate-600 lg:grid lg:gap-x-5 ${kolomJurnal}`}>
        <div>Kelas</div><div>Mapel dan materi</div><div>Guru</div><div>Kehadiran</div><div className={kepala ? "" : "text-right"}>Pemeriksaan</div>
      </div>
      {blok.map((jm) => {
        const isi = daftar.filter((p) => p.jamMulai === jm);
        const lowong = kosongTampil.filter((j) => j.jamMulai === jm);
        const belumBlok = isi.filter((p) => !p.diperiksaPada).length;
        const labelJam = `Mulai jam ke-${jm}`;
        return (
          <section key={jm} aria-label={labelJam} className="divide-y divide-slate-100">
            <div className="flex flex-wrap items-baseline justify-between gap-2 bg-slate-50 px-4 py-2">
              <h2 className="text-[13px] font-semibold text-slate-900">{labelJam}{mulai(jm) && <span className="font-normal text-slate-500 tabular-nums">, {titik(mulai(jm))}</span>}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs text-slate-500">{isi.length} jurnal{kepala && belumBlok > 0 && <span className="text-amber-700">, {belumBlok} belum diperiksa</span>}</p>
                {kepala && belumBlok > 0 && (
                  <form action={tandaiDiperiksa}>
                    {isi.filter((p) => !p.diperiksaPada).map((p) => <input key={p.id} type="hidden" name="id" value={p.id} />)}
                    <Tombol varian="teks" kecil>Setujui semua ({belumBlok})</Tombol>
                  </form>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {lowong.map((j) => (
                <article key={j.id} className={`flex flex-col gap-2 lg:grid lg:items-start lg:gap-x-5 bg-red-50/60 px-4 py-2.5 shadow-[inset_3px_0_0_var(--color-red-600)] ${kolomJurnal}`}>
                  <div className="shrink-0"><Lencana kecil nada="merah">{j.kelas.nama}</Lencana><p className="mt-1 text-xs text-slate-500">{jamPel(j)}</p></div>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">{j.mapel.nama}<Lencana nada="merah">Belum diisi</Lencana></p>
                  </div>
                  <div className="min-w-0 text-[12.5px] text-slate-700">{tanpaGelar(j.guru.nama)}</div>
                  <div className="text-[12.5px] text-slate-500">–</div>
                  <div className="text-[12.5px] text-red-700 lg:text-right">Jam sudah lewat</div>
                </article>
              ))}

              {isi.map((p) => {
                const r = hitungStatus(p.absensi.map((a) => a.status));
                const tidakHadir = p.absensi.filter((a) => a.status !== "H");
                return (
                  <article key={p.id} className={`flex flex-col gap-2 px-4 py-2.5 lg:grid ${kolomJurnal} lg:items-start lg:gap-x-5 ${p.catatan ? "shadow-[inset_3px_0_0_var(--color-amber-400)]" : ""}`}>
                    <div className="flex min-w-0 items-start gap-2 lg:contents">
                      <div className="shrink-0"><Lencana kecil>{p.kelas.nama}</Lencana><p className="mt-1 text-xs text-slate-500">{jamPel(p)}</p></div>
                      <div className="min-w-0 space-y-1">
                        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-semibold text-slate-900">
                          <Link href={`/jurnal/${p.id}`} className="hover:text-utama-700 hover:underline">{p.mapel.nama}</Link>
                          {p.kd && <span className="text-xs font-normal text-slate-400">{p.kd.length > 24 ? `${p.kd.slice(0, 24)}…` : p.kd}</span>}
                        </p>
                        <p className="text-[12.5px] text-slate-700 lg:line-clamp-2">{p.materi}</p>
                        {p.catatan && <p className="inline-flex max-w-full items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-900">Catatan guru: {p.catatan}</p>}
                        {p.catatanKepala && <p className="rounded-md bg-sky-50 px-2.5 py-1 text-xs text-sky-900">Catatan kepala: {p.catatanKepala}</p>}
                        <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-normal text-slate-600 lg:hidden">{p.guru.nama}
                          {p.pengganti && <><Lencana kecil nada="kuning">Pengganti</Lencana>{p.jadwal && <span className="text-xs text-slate-400">(menggantikan {p.jadwal.guru.nama}{p.jadwal.mapelId !== p.mapelId && `, ${singkatMapel(p.jadwal.mapel.nama)}`})</span>}</>}
                        </p>
                      </div>
                    </div>
                    <div className="hidden min-w-0 text-[12.5px] text-slate-700 lg:block">
                      <p>{p.guru.nama}</p>
                      {p.pengganti && <p className="flex flex-wrap items-center gap-1.5">
                        <Lencana kecil nada="kuning">Pengganti</Lencana>
                        {p.jadwal && <span className="text-xs text-slate-400">(menggantikan {p.jadwal.guru.nama}{p.jadwal.mapelId !== p.mapelId && `, ${singkatMapel(p.jadwal.mapel.nama)}`})</span>}
                      </p>}
                    </div>
                    <div className="flex w-full flex-wrap items-start gap-2 lg:w-auto lg:flex-col lg:items-start lg:gap-1">
                      <div className="flex items-center gap-1">
                        <Lencana kecil>H {r.H}</Lencana>
                        {r.S > 0 && <Lencana kecil nada="biru">S {r.S}</Lencana>}
                        {r.I > 0 && <Lencana kecil nada="kuning">I {r.I}</Lencana>}
                        {r.A > 0 && <Lencana kecil nada="merah">A {r.A}</Lencana>}
                      </div>
                      {tidakHadir.length > 0
                        ? <>
                            <p className="text-xs text-slate-500 lg:hidden">Tidak hadir: {tidakHadir.map((a) => `${a.siswa.nama} (${a.status})`).join(", ")}</p>
                            <p className="hidden text-xs text-slate-500 lg:block">{tidakHadir.map((a) => `${a.siswa.nama} (${a.status})`).join(", ")}</p>
                          </>
                        : <p className="text-xs text-emerald-700">Hadir semua</p>}
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-2 lg:flex-col lg:items-end lg:gap-1 lg:text-right">
                      {p.diperiksaPada
                        ? <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-600" />Diperiksa{p.diperiksaOleh && !kepala ? ` ${tanpaGelar(p.diperiksaOleh.nama)}` : ""}</span>
                        : kepala
                          ? <span className="inline-flex items-center gap-1.5 text-xs text-amber-700"><span className="size-1.5 rounded-full bg-amber-500" />Belum diperiksa</span>
                          : <span className="text-xs text-slate-500">Menunggu kepala</span>}
                      {kepala && (p.diperiksaPada ? (
                        <form action={batalPeriksa}><input type="hidden" name="id" value={p.id} /><Tombol varian="teks" kecil>Batalkan</Tombol></form>
                      ) : (
                        <form action={tandaiDiperiksa} className="flex items-center gap-1.5">
                          <input type="hidden" name="id" value={p.id} />
                          <input aria-label={`Catatan untuk ${p.guru.nama} (opsional)`} name="catatan" placeholder="Catatan (opsional)"
                            className="h-8 w-36 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-utama-500 focus:outline-none" />
                          <Tombol kecil>Periksa</Tombol>
                        </form>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      </div>}
    </div>
  );
}
