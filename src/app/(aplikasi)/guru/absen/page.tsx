import { BarProgres, KepalaHalaman, Lencana, warna } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { liburTanggal } from "@/lib/data-libur";
import { awalBulan, formatTanggal, keDbDate, tanggalLokal, ZONA } from "@/lib/waktu";
import { LABEL_STATUS_GURU, type StatusGuru } from "@/lib/tipe";
import { FormAbsenGuru } from "./form-absen-guru";

export const metadata: Metadata = { title: "Absen Saya" };

const NADA = { HADIR: "hijau", IZIN: "kuning", SAKIT: "merah", DINAS: "biru", CUTI: "netral" } as const;

export default async function HalamanAbsenSaya() {
  const u = await wajibLogin();
  const tanggal = tanggalLokal();
  const [absen, pengaturan, bulanan, riwayat, libur] = await Promise.all([
    db.absensiGuru.findUnique({ where: { penggunaId_tanggal: { penggunaId: u.id, tanggal: keDbDate(tanggal) } } }),
    db.pengaturan.findUnique({ where: { id: 1 }, select: { lat: true, lng: true, radiusMeter: true, namaMadrasah: true, alamat: true, batasSinkronJam: true } }),
    db.absensiGuru.groupBy({
      by: ["status"],
      where: { penggunaId: u.id, tanggal: { gte: keDbDate(awalBulan(tanggal)), lte: keDbDate(tanggal) } },
      _count: true,
    }),
    db.absensiGuru.findMany({
      where: { penggunaId: u.id, tanggal: { lt: keDbDate(tanggal) } },
      orderBy: { tanggal: "desc" }, take: 5,
      select: { id: true, tanggal: true, status: true, waktuMasuk: true, jarakMeter: true, dalamRadius: true, keterangan: true },
    }),
    liburTanggal(tanggal),
  ]);
  const jam = (d: Date) => new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(d).replace(".", ":");
  const tgl = (d: Date) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
  const jumlah = (s: StatusGuru) => bulanan.find((b) => b.status === s)?._count ?? 0;
  const tercatat = bulanan.reduce((n, b) => n + b._count, 0);

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Absen saya" }]} judul="Absen saya" keterangan={`${formatTanggal(tanggal)} · Status kehadiran hari ini`}
        samping={absen ? <Lencana nada={NADA[absen.status]}>● {LABEL_STATUS_GURU[absen.status]} · {jam(absen.waktuMasuk)} WITA</Lencana> : <Lencana nada="kuning">● {libur ? `Libur: ${libur.nama}, tidak wajib absen` : "Belum absen hari ini"}</Lencana>} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {absen ? (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-semibold text-slate-900">Kehadiran hari ini</h2>
                <Lencana nada={NADA[absen.status]}>{LABEL_STATUS_GURU[absen.status]}</Lencana>
              </div>
              <div className="flex flex-wrap items-start gap-5 p-5">
                {absen.fotoPath && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/foto/${absen.id}`} alt="Foto absen" className="w-36 rounded-lg border border-slate-200" />
                )}
                <dl className="grid min-w-0 flex-1 gap-3 text-[13px]">
                  <div><dt className="text-xs text-slate-500">Tercatat pukul</dt><dd className="font-mono font-semibold text-slate-900">{jam(absen.waktuMasuk)} WITA</dd></div>
                  {absen.jarakMeter != null && <div><dt className="text-xs text-slate-500">Jarak dari madrasah</dt>
                    <dd className="flex items-center gap-2 text-slate-900">±{absen.jarakMeter} m {absen.dalamRadius === false ? <Lencana kecil nada="kuning">Di luar area</Lencana> : <Lencana kecil nada="hijau">Dalam area</Lencana>}</dd></div>}
                  {absen.keterangan && <div><dt className="text-xs text-slate-500">Keterangan</dt><dd className="text-slate-900">{absen.keterangan}</dd></div>}
                </dl>
              </div>
            </section>
          ) : (
            <FormAbsenGuru penggunaId={u.id} tanggal={tanggal} zona={ZONA} lokasiMadrasah={pengaturan?.lat != null && pengaturan.lng != null
              ? { lat: pengaturan.lat, lng: pengaturan.lng, radius: pengaturan.radiusMeter } : null} />
          )}
        </div>

        <aside className="grid min-w-0 gap-4">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Ringkasan bulan ini</h2>
              <span className="text-xs text-slate-500">{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: ZONA }).format(keDbDate(tanggal))}</span>
            </div>
            <div className="space-y-4 p-5">
              <dl className="grid grid-cols-4 gap-2 text-center">
                {(Object.keys(LABEL_STATUS_GURU) as StatusGuru[]).map((s) => (
                  <div key={s} className={`rounded-lg border px-1 py-2.5 ${warna[NADA[s]].latar}`}>
                    <dt className={`text-[11.5px] ${warna[NADA[s]].teks}`}>{s === "DINAS" ? "Dinas" : LABEL_STATUS_GURU[s]}</dt>
                    <dd className={`mt-1 font-display text-xl font-bold tabular-nums ${warna[NADA[s]].teks}`}>{jumlah(s)}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="mb-1.5 flex justify-between text-xs text-slate-600">Hari tercatat<b className="text-utama-700">{tercatat} hari · {jumlah("HADIR")} hadir</b></p>
                <BarProgres segmen={[{ nilai: tercatat ? (jumlah("HADIR") / tercatat) * 100 : 0, nada: "hijau" }]} />
              </div>
            </div>
          </section>

          {pengaturan && (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-utama-100 bg-utama-50 text-utama-700"><Ikon nama="absen" className="size-5" /></span>
                <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{pengaturan.namaMadrasah}</p>{pengaturan.alamat && <p className="text-xs text-slate-500">{pengaturan.alamat}</p>}</div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2.5 text-[13px]">
                <div className="rounded-lg bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">Radius absen</dt><dd className="font-mono font-semibold text-slate-900">{pengaturan.radiusMeter} m</dd></div>
                <div className="rounded-lg bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">Batas kirim luring</dt><dd className="font-mono font-semibold text-slate-900">{pengaturan.batasSinkronJam % 24 ? `${pengaturan.batasSinkronJam} jam` : `${pengaturan.batasSinkronJam / 24} hari`}</dd></div>
              </dl>
            </section>
          )}

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <h2 className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">Riwayat absen terakhir</h2>
            {!riwayat.length && <p className="px-5 py-6 text-center text-[13px] text-slate-500">Belum ada riwayat absen.</p>}
            <ul className="divide-y divide-slate-100">
              {riwayat.map((r) => (
                <li key={r.id} className="px-5 py-3">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-slate-900">{tgl(r.tanggal)}<Lencana kecil nada={NADA[r.status]}>{LABEL_STATUS_GURU[r.status]}</Lencana></p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono">{jam(r.waktuMasuk)} WITA</span>
                    {r.status === "HADIR" && r.jarakMeter != null && <>· {r.dalamRadius === false ? <Lencana kecil nada="kuning">Di luar area ({r.jarakMeter} m)</Lencana> : <span>Dalam area ({r.jarakMeter} m)</span>}</>}
                    {r.status !== "HADIR" && r.keterangan && <span className="truncate">· {r.keterangan}</span>}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
