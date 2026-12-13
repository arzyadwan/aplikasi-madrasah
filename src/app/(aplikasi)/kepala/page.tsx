import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { DeretKartuAngka, KartuAngka, KepalaHalaman, KosongTenang, Lencana, Panel, PanelGeser, PemilihTanggal, TeksNada, Tombol } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { tanpaGelar } from "@/lib/data-beranda";
import { pantauanHarian } from "@/lib/data-pantauan";
import { formatTanggal, keDbDate, tanggalLokal, validTanggal } from "@/lib/waktu";
import { nadaStatus, persen, statusSiswa, totalKelas } from "./rekap-kelas";
import { TabelKelas } from "./tabel-kelas";
import { tandaiDiperiksa } from "./jurnal/aksi";

export const metadata: Metadata = { title: "Pantauan harian" };

export default async function HalamanPantauan({ searchParams }: PageProps<"/kepala">) {
  const u = await wajibLogin(["KEPALA", "ADMIN"]);
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const tanggal = validTanggal(sp.tanggal) ? sp.tanggal : hariIni;
  const [p, jurnal, belumDiperiksa] = await Promise.all([
    pantauanHarian(tanggal),
    db.pertemuan.aggregate({ where: { tanggal: keDbDate(tanggal) }, _count: { _all: true, diperiksaPada: true } }),
    db.pertemuan.findMany({
      where: { tanggal: keDbDate(tanggal), diperiksaPada: null },
      orderBy: [{ jamMulai: "asc" }, { kelas: { nama: "asc" } }],
      take: 100,
      select: {
        id: true,
        jamMulai: true,
        jamSelesai: true,
        materi: true,
        catatan: true,
        pengganti: true,
        kelas: { select: { nama: true } },
        mapel: { select: { nama: true } },
        guru: { select: { nama: true } },
      },
    }),
  ]);
  const menunggu = jurnal._count._all - jurnal._count.diperiksaPada;
  const persenMenunggu = persen(menunggu, jurnal._count._all);
  const urlGuru = `/kepala/guru?tanggal=${tanggal}`;
  const urlJurnal = `/kepala/jurnal?tanggal=${tanggal}`;
  const urlPeriksa = `${urlJurnal}&status=belum`;
  const tanggalPanel = tanggal.split("-").reverse().join("/");
  const bolehMenyetujui = u.peran === "KEPALA";
  const total = totalKelas(p.perKelas);
  const jumlahCatatan = statusSiswa.reduce((n, s) => n + total[s], 0);
  const persenGuru = persen(p.guru.sudahAbsen, p.guru.total);
  const persenJurnal = persen(p.jadwal.terisi, p.jadwal.total);
  const { HADIR, IZIN, DINAS, SAKIT } = p.statusGuruAktif;
  const belumAbsenTindakan = p.belumAbsen.filter((g) => g.sudahMulai);
  const belumJurnalTindakan = p.belumJurnal.filter((j) => j.lewat);
  const jadwalBelumWaktunya = p.belumJurnal.filter((j) => !j.lewat).length;
  const guruBelumMulai = p.belumAbsen.filter((g) => !g.sudahMulai).length;
  const perhatian = belumAbsenTindakan.length + belumJurnalTindakan.length + p.luarArea.length;

  return <div className="space-y-6">
    <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Pantauan harian" }]} judul="Pantauan harian" keterangan={`${formatTanggal(tanggal)} · Rekap operasional madrasah`}
      aksi={<><Suspense><PemilihTanggal nilai={tanggal} maks={hariIni} hariIni={hariIni} /></Suspense>
        <PanelGeser
          tombol={menunggu ? `Periksa ${menunggu} jurnal` : "Periksa jurnal"}
          ikon="centang"
          judul={`Periksa jurnal (${menunggu} tersisa)`}
          label={`Verifikasi kepala madrasah · ${tanggalPanel}`}
          kaki={<>
            {!bolehMenyetujui && <span className="mr-auto text-[12px] text-slate-500">Hanya kepala madrasah yang dapat menyetujui jurnal.</span>}
            <Link href={urlPeriksa} className="mr-auto text-[12px] font-semibold text-utama-700">Buka halaman Jurnal mengajar →</Link>
            <form method="dialog"><Tombol type="submit" varian="garis" kecil>Tutup</Tombol></form>
            {bolehMenyetujui && belumDiperiksa.length > 0 && (
              <form action={tandaiDiperiksa}>
                {belumDiperiksa.map((j) => <input key={j.id} type="hidden" name="id" value={j.id} />)}
                <Tombol kecil>Setujui semua yang tampil</Tombol>
              </form>
            )}
          </>}
        >
          <p className="mb-4 text-[13px] text-slate-500">Jurnal mengajar pada tanggal ini yang menunggu persetujuan kepala madrasah.</p>
          {belumDiperiksa.length ? (
            <div className="space-y-3">
              {belumDiperiksa.map((j) => (
                <article key={j.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-1">
                      <Lencana kecil>{j.kelas.nama}</Lencana>
                      <span className="text-xs text-slate-500">· Jam {j.jamMulai}–{j.jamSelesai}</span>
                    </div>
                    {bolehMenyetujui && (
                      <form action={tandaiDiperiksa} className="shrink-0">
                        <input type="hidden" name="id" value={j.id} />
                        <Tombol kecil>Setujui</Tombol>
                      </form>
                    )}
                  </div>
                  <p className="mt-3 text-[14px] font-semibold text-slate-900">{j.mapel.nama}</p>
                  <p className="text-[12.5px] text-slate-500">{tanpaGelar(j.guru.nama)}</p>
                  <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[12.5px]">Materi: {j.materi}</p>
                  {j.catatan && <p className="mt-2 text-[12px] text-slate-500">Catatan: {j.catatan}</p>}
                  {j.pengganti && <div className="mt-2"><Lencana kecil nada="kuning">Pengganti</Lencana></div>}
                </article>
              ))}
            </div>
          ) : <KosongTenang>Semua jurnal pada tanggal ini sudah diperiksa.</KosongTenang>}
        </PanelGeser></>} />
    <DeretKartuAngka>
      <KartuAngka label="Guru sudah absen" nilai={p.guru.sudahAbsen} penyebut={p.guru.total}
        lencana={{ teks: p.guru.total ? `${Math.round(persenGuru)}%` : "–", nada: "hijau" }}
        progres={[{ nilai: persen(HADIR, p.guru.total), nada: "hijau" }, { nilai: persen(IZIN + DINAS, p.guru.total), nada: "hijauMuda" }, { nilai: persen(SAKIT, p.guru.total), nada: "biru" }]}
        keterangan={<>{HADIR} hadir · {IZIN + DINAS} izin/dinas{SAKIT > 0 && ` · ${SAKIT} sakit`}</>} />
      <KartuAngka label="Jurnal terisi" nilai={p.jadwal.terisi} penyebut={p.jadwal.total}
        lencana={{ teks: p.jadwal.total ? `${Math.round(persenJurnal)}%` : "–", nada: "hijau" }}
        progres={[{ nilai: persenJurnal, nada: "hijau" }]} keterangan={<TeksNada nada={p.belumJurnal.length ? "merah" : "netral"}>{p.belumJurnal.length} jadwal belum diisi</TeksNada>} />
      <KartuAngka label="Kehadiran siswa" nilai={total.H} penyebut={jumlahCatatan} satuan="hadir"
        lencana={{ teks: p.siswa.persenHadir == null ? "–" : `${p.siswa.persenHadir}%`, nada: "hijau" }}
        progres={statusSiswa.map((s) => ({ nilai: persen(total[s], jumlahCatatan), nada: nadaStatus[s] }))}
        keterangan={<>H {total.H} · S {total.S} · I {total.I} · A {total.A}</>} />
      <KartuAngka label="Jurnal belum diperiksa" nilai={menunggu} satuan="jurnal"
        lencana={{ teks: jurnal._count._all ? `${Math.round(persenMenunggu)}%` : "–", nada: "kuning" }}
        progres={[{ nilai: persenMenunggu, nada: "kuning" }]}
        keterangan={<span className="flex justify-between gap-2"><span>Menunggu verifikasi kepala</span>
          <Link href={urlPeriksa} className="font-semibold text-utama-700">Periksa →</Link></span>} />
    </DeretKartuAngka>
    <Panel judul={tanggal === hariIni ? "Perlu perhatian hari ini" : "Perlu perhatian"} jumlah={perhatian}>
      {perhatian ? <div className="divide-y divide-slate-100">
        {belumAbsenTindakan.length > 0 && <section className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900"><span className="size-2 shrink-0 rounded-full bg-amber-500" />Guru belum absen <span className="text-slate-500">({belumAbsenTindakan.length})</span></h3>
            <ul className="mt-2 space-y-1.5">
              {belumAbsenTindakan.slice(0, 3).map((g) => <li key={g.id} className="min-w-0 truncate text-[13px]"><span className="font-medium text-slate-900">{g.nama}</span><span className="text-xs text-slate-500"> · mengajar mulai {g.mulaiMengajar?.replace(":", ".")}</span></li>)}
            </ul>
            {belumAbsenTindakan.length > 3 && <p className="mt-1 text-xs text-slate-500">+{belumAbsenTindakan.length - 3} lainnya</p>}
          </div>
          <Link href={urlGuru} className="order-last w-full text-xs font-semibold text-utama-700 sm:order-none sm:w-auto">Lihat kehadiran guru →</Link>
        </section>}
        {belumJurnalTindakan.length > 0 && <section className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900"><span className="size-2 shrink-0 rounded-full bg-red-600" />Jurnal belum diisi <span className="text-slate-500">({belumJurnalTindakan.length})</span></h3>
            <ul className="mt-2 space-y-1.5">
              {belumJurnalTindakan.slice(0, 3).map((j) => <li key={j.id} className="min-w-0 truncate text-[13px]"><span className="font-medium text-slate-900">{j.guru.nama}</span><span className="text-xs text-slate-500"> · {j.kelas.nama} · {j.mapel.nama} · Jam {j.jamMulai}–{j.jamSelesai}</span></li>)}
            </ul>
            {belumJurnalTindakan.length > 3 && <p className="mt-1 text-xs text-slate-500">+{belumJurnalTindakan.length - 3} lainnya</p>}
          </div>
          <Link href={`${urlJurnal}&status=kosong`} className="order-last w-full text-xs font-semibold text-utama-700 sm:order-none sm:w-auto">Lihat jurnal →</Link>
        </section>}
        {p.luarArea.length > 0 && <section className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900"><span className="size-2 shrink-0 rounded-full bg-amber-500" />Absen di luar area <span className="text-slate-500">({p.luarArea.length})</span></h3>
            <ul className="mt-2 space-y-1.5">
              {p.luarArea.slice(0, 3).map((g) => <li key={g.id} className="min-w-0 truncate text-[13px]"><span className="font-medium text-slate-900">{g.nama}</span><span className="text-xs text-slate-500"> · {g.keterangan ?? "Tanpa keterangan"}</span></li>)}
            </ul>
            {p.luarArea.length > 3 && <p className="mt-1 text-xs text-slate-500">+{p.luarArea.length - 3} lainnya</p>}
          </div>
          <Link href={urlGuru} className="order-last w-full text-xs font-semibold text-utama-700 sm:order-none sm:w-auto">Lihat kehadiran guru →</Link>
        </section>}
      </div> : <div className="flex items-center gap-2 text-[13px] text-slate-600">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="m4 10 4 4 8-8" /></svg>
        <span>{tanggal === hariIni ? "Tidak ada yang perlu ditindaklanjuti saat ini." : "Tidak ada yang perlu ditindaklanjuti pada tanggal ini."}</span>
      </div>}
      {(jadwalBelumWaktunya > 0 || guruBelumMulai > 0) && <p className="mt-3 text-xs text-slate-500">{jadwalBelumWaktunya} jadwal belum waktunya · {guruBelumMulai} guru belum absen (belum mulai mengajar)</p>}
    </Panel>
    <TabelKelas kelas={p.perKelas} />
  </div>;
}
