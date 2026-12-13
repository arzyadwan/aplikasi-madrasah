import type { Metadata } from "next";
import { Suspense } from "react";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatTanggal, keDbDate, nomorHari, tanggalLokal, validTanggal, ZONA } from "@/lib/waktu";
import { LABEL_STATUS_GURU } from "@/lib/tipe";
import { KepalaHalaman, KosongTenang, Lencana, NamaAvatar, Panel, PemilihTanggal, Tabel } from "@/components/ui";

export const metadata: Metadata = { title: "Kehadiran Guru" };

export default async function HalamanKehadiranGuru({ searchParams }: PageProps<"/kepala/guru">) {
  await wajibLogin(["KEPALA", "ADMIN"]);
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const tanggal = validTanggal(sp.tanggal) ? sp.tanggal : hariIni;

  const [pengguna, absen, jadwal, pertemuan] = await Promise.all([
    db.pengguna.findMany({ where: { aktif: true }, select: { id: true, nama: true, peran: true }, orderBy: { nama: "asc" } }),
    db.absensiGuru.findMany({ where: { tanggal: keDbDate(tanggal) } }),
    db.jadwal.groupBy({ by: ["guruId"], where: { hari: nomorHari(tanggal) }, _count: true }),
    db.pertemuan.groupBy({ by: ["guruId"], where: { tanggal: keDbDate(tanggal) }, _count: true }),
  ]);
  const petaAbsen = new Map(absen.map((a) => [a.penggunaId, a]));
  const petaJadwal = new Map(jadwal.map((j) => [j.guruId, j._count]));
  const petaJurnal = new Map(pertemuan.map((p) => [p.guruId, p._count]));
  const jam = (d: Date) => new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(d);

  return (
    <div className="space-y-4">
      <KepalaHalaman judul="Kehadiran guru" jejak={[{ label: "Hari ini" }, { label: "Kehadiran guru" }]}
        keterangan={`${formatTanggal(tanggal)} · ${absen.length} dari ${pengguna.length} sudah absen`}
        aksi={<Suspense><PemilihTanggal nilai={tanggal} maks={hariIni} hariIni={hariIni} /></Suspense>} />
      <Panel judul="Daftar kehadiran" jumlah={pengguna.length} tanpaPadding
        keterangan="Kolom jurnal menunjukkan jumlah jurnal yang diisi dibandingkan dengan jadwal mengajar pada tanggal terpilih.">
        <div className="divide-y divide-slate-100 md:hidden">
          {!pengguna.length && <KosongTenang>Belum ada pengguna aktif.</KosongTenang>}
          {pengguna.map((g) => {
            const a = petaAbsen.get(g.id);
            const j = petaJadwal.get(g.id) ?? 0;
            return (
              <article key={g.id} className="min-w-0 space-y-3 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <NamaAvatar nama={g.nama} />
                  {a ? (
                    <Lencana nada={a.status === "HADIR" ? "hijau" : a.status === "IZIN" ? "kuning" : "biru"}>
                      {LABEL_STATUS_GURU[a.status]}
                    </Lencana>
                  ) : <Lencana nada="merah">Belum absen</Lencana>}
                </div>
                <div className="min-w-0 space-y-1 text-xs text-slate-500">
                  {a?.keterangan && <p className="break-words">{a.keterangan}</p>}
                  <p>
                    Jam masuk: {a ? jam(a.waktuMasuk) : "—"}
                    {a?.diisiDiPerangkat && a.dibuatPada.getTime() - a.diisiDiPerangkat.getTime() > 10 * 60000 ? ` · dikirim ${jam(a.dibuatPada)} (offline)` : ""}
                  </p>
                  <p>
                    Lokasi: {a?.jarakMeter != null ? (
                      <span className={a.dalamRadius === false ? "font-semibold text-red-700" : ""}>
                        ±{a.jarakMeter} m{a.dalamRadius === false ? " (luar area)" : ""}
                      </span>
                    ) : a?.lat != null ? "tercatat" : "—"}
                    {a?.lat != null && (
                      <>
                        {" · "}
                        <a className="text-utama-700 underline" target="_blank" rel="noreferrer"
                          href={`https://www.google.com/maps?q=${a.lat},${a.lng}`}>peta</a>
                      </>
                    )}
                  </p>
                  <p>Jurnal: {j ? `${petaJurnal.get(g.id) ?? 0}/${j}` : "—"}</p>
                  <p>
                    Foto: {a?.fotoPath ? (
                      <a className="text-utama-700 underline" href={`/api/foto/${a.id}`} target="_blank" rel="noreferrer">Lihat foto</a>
                    ) : "—"}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
        <div className="hidden md:block">
          <Tabel lengket className="min-w-[680px]">
          <thead>
            <tr><th>Nama</th><th>Status</th><th>Jam</th><th>Lokasi</th><th>Jurnal</th><th>Foto</th></tr>
          </thead>
          <tbody>
            {pengguna.map((g) => {
              const a = petaAbsen.get(g.id);
              const j = petaJadwal.get(g.id) ?? 0;
              return (
                <tr key={g.id}>
                  <td><NamaAvatar nama={g.nama} /></td>
                  <td>
                    {a ? (
                      <Lencana nada={a.status === "HADIR" ? "hijau" : a.status === "IZIN" ? "kuning" : "biru"}>
                        {LABEL_STATUS_GURU[a.status]}
                      </Lencana>
                    ) : <Lencana nada="merah">Belum absen</Lencana>}
                    {a?.keterangan && <span className="block text-xs text-slate-500">{a.keterangan}</span>}
                  </td>
                  <td className="whitespace-nowrap">{a ? jam(a.waktuMasuk) : "–"}{a?.diisiDiPerangkat && a.dibuatPada.getTime() - a.diisiDiPerangkat.getTime() > 10 * 60000 ? <span className="block text-xs text-slate-500">dikirim {jam(a.dibuatPada)} (offline)</span> : null}</td>
                  <td className="whitespace-nowrap text-xs">
                    {a?.jarakMeter != null ? (
                      <span className={a.dalamRadius === false ? "font-semibold text-red-700" : ""}>
                        ±{a.jarakMeter} m{a.dalamRadius === false ? " (luar area)" : ""}
                      </span>
                    ) : a?.lat != null ? "tercatat" : "–"}
                    {a?.lat != null && (
                      <a className="block text-utama-700 underline" target="_blank" rel="noreferrer"
                        href={`https://www.google.com/maps?q=${a.lat},${a.lng}`}>peta</a>
                    )}
                  </td>
                  <td>{j ? `${petaJurnal.get(g.id) ?? 0}/${j}` : "–"}</td>
                  <td>
                    {a?.fotoPath ? (
                      <a href={`/api/foto/${a.id}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/foto/${a.id}`} alt={`Foto ${g.nama}`} className="h-12 w-12 rounded object-cover" loading="lazy" />
                      </a>
                    ) : "–"}
                  </td>
                </tr>
              );
            })}
            {!pengguna.length && <tr><td colSpan={6}><KosongTenang>Belum ada pengguna aktif.</KosongTenang></td></tr>}
          </tbody>
          </Tabel>
        </div>
      </Panel>
    </div>
  );
}
