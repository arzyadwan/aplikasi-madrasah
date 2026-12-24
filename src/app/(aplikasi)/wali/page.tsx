import { ChipFilter, DeretChip, KepalaHalaman, KosongTenang, Lencana, NamaAvatar, Panel, PemilihTanggal, Tabel, TautanTombol, TeksNada } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { TandaLibur } from "@/components/tanda-libur";
import { semuaJadwalTanggal } from "@/lib/data-guru";
import { akhirBulan, awalBulan, formatTanggal, keDbDate, tanggalLokal, validTanggal } from "@/lib/waktu";
import { singkatMapel } from "@/lib/mapel-pengganti";

export const metadata: Metadata = { title: "Kelas Saya" };

const NADA = { H: "hijau", S: "biru", I: "kuning", A: "merah" } as const;

const jamPel = (x: { jamMulai: number; jamSelesai: number }) => x.jamMulai === x.jamSelesai ? `${x.jamMulai}` : `${x.jamMulai}–${x.jamSelesai}`;

export default async function HalamanWali({ searchParams }: PageProps<"/wali">) {
  const u = await wajibLogin();
  const sp = await searchParams;
  if (u.kelasWali.length === 0) {
    return <div className="space-y-4"><KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Kelas saya" }]} judul="Kelas saya" keterangan="Belum ada kelas yang ditugaskan." /><Panel judul="Penugasan wali kelas"><KosongTenang>Anda belum ditetapkan sebagai wali kelas.</KosongTenang></Panel></div>;
  }
  const kelas = u.kelasWali.find((k) => k.id === sp.kelas) ?? u.kelasWali[0];
  const hariIni = tanggalLokal();
  const tanggal = validTanggal(sp.tanggal) ? sp.tanggal : hariIni;

  const [jadwal, siswa, absensi] = await Promise.all([
    semuaJadwalTanggal(tanggal, { kelasId: kelas.id }),
    db.siswa.findMany({ where: { kelasId: kelas.id, aktif: true }, select: { id: true, nama: true, nis: true }, orderBy: { nama: "asc" } }),
    db.absensiSiswa.findMany({
      where: { pertemuan: { kelasId: kelas.id, tanggal: keDbDate(tanggal) } },
      select: { siswaId: true, status: true, pertemuan: { select: { jadwalId: true } } },
    }),
  ]);
  const peta = new Map(absensi.map((a) => [`${a.siswaId}|${a.pertemuan.jadwalId}`, a.status]));
  const tautanRekap = `/api/laporan?jenis=siswa&kelas=${kelas.id}&dari=${awalBulan(tanggal)}&sampai=${akhirBulan(tanggal)}`;

  return (
    <div className="space-y-4">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: `Kelas ${kelas.nama}` }]} judul={`Kelas ${kelas.nama}`} samping={<TandaLibur tanggal={tanggal} />} keterangan={`${formatTanggal(tanggal)}, ${siswa.length} siswa`} aksi={
        <div className="flex flex-wrap items-center gap-2">
          {u.kelasWali.length > 1 && (
            <DeretChip>
              {u.kelasWali.map((k) => (
                <ChipFilter aktif={k.id === kelas.id} key={k.id} href={`/wali?kelas=${k.id}&tanggal=${tanggal}`}>{k.nama}</ChipFilter>
              ))}
            </DeretChip>
          )}
          <Suspense><PemilihTanggal nilai={tanggal} maks={hariIni} hariIni={hariIni} /></Suspense>
        </div>
      } />

      <Panel judul="Jadwal dan jurnal" jumlah={jadwal.length} tanpaPadding>
        <div className="divide-y divide-slate-100 md:hidden">
          {jadwal.map((j) => (
            <article key={j.id} className="min-w-0 space-y-3 p-4">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block break-words text-sm text-slate-900">{(j.pertemuan?.mapel ?? j.mapel).nama}</strong>
                  <span className="text-xs text-slate-500">{j.jamMulai}–{j.jamSelesai}, {j.waktu.replaceAll(":", ".")}</span>
                </div>
                {j.pertemuan ? <Lencana nada="hijau">Diisi</Lencana> : tanggal === hariIni ? <Lencana>Belum diisi</Lencana> : <Lencana nada="merah">Tidak diisi</Lencana>}
              </div>
              <div className="min-w-0 text-xs text-slate-500">
                <NamaAvatar nama={j.guru.nama} />
              </div>
              <div className="text-sm">
                {j.pertemuan ? (
                  <span className="text-xs">
                    Diisi {j.pertemuan.namaGuru}{j.pertemuan.pengganti ? ` (pengganti${j.pertemuan.mapel.id === j.mapel.id ? "" : ` ${singkatMapel(j.mapel.nama)}`})` : ""}, H {j.pertemuan.rekap.H}, S {j.pertemuan.rekap.S}, I {j.pertemuan.rekap.I}, A {j.pertemuan.rekap.A}{" "}
                    <Link href={`/jurnal/${j.pertemuan.id}`} className="font-semibold text-utama-700 hover:underline">Lihat jurnal</Link>
                  </span>
                ) : tanggal === hariIni ? (
                  <TautanTombol href={`/guru/isi?jadwal=${j.id}`} varian="teks">Belum diisi, isi sebagai wali kelas</TautanTombol>
                ) : <Lencana nada="merah">Tidak diisi</Lencana>}
              </div>
            </article>
          ))}
          {jadwal.length === 0 && <KosongTenang>Tidak ada jadwal.</KosongTenang>}
        </div>
        <div className="hidden md:block">
          <Tabel>
          <thead><tr><th>Jam</th><th>Mapel</th><th>Guru</th><th>Status</th></tr></thead>
          <tbody>
            {jadwal.map((j) => (
              <tr key={j.id}>
                <td className="whitespace-nowrap">{j.jamMulai}–{j.jamSelesai}<span className="block text-xs text-slate-500">{j.waktu.replaceAll(":", ".")}</span></td>
                <td>{(j.pertemuan?.mapel ?? j.mapel).nama}</td>
                <td><NamaAvatar nama={j.guru.nama} /></td>
                <td>
                  {j.pertemuan ? (
                    <span className="text-xs">
                      Diisi {j.pertemuan.namaGuru}{j.pertemuan.pengganti ? ` (pengganti${j.pertemuan.mapel.id === j.mapel.id ? "" : ` ${singkatMapel(j.mapel.nama)}`})` : ""}<br />
                      H {j.pertemuan.rekap.H}, S {j.pertemuan.rekap.S}, I {j.pertemuan.rekap.I}, A {j.pertemuan.rekap.A}{" "}
                    <Link href={`/jurnal/${j.pertemuan.id}`} className="font-semibold text-utama-700 hover:underline">Lihat jurnal</Link>
                    </span>
                  ) : tanggal === hariIni ? (
                    <TautanTombol href={`/guru/isi?jadwal=${j.id}`} varian="teks">Belum diisi, isi sebagai wali kelas</TautanTombol>
                  ) : <Lencana nada="merah">Tidak diisi</Lencana>}
                </td>
              </tr>
            ))}
            {jadwal.length === 0 && <tr><td colSpan={4}><KosongTenang>Tidak ada jadwal.</KosongTenang></td></tr>}
          </tbody>
          </Tabel>
        </div>
      </Panel>

      {jadwal.length > 0 && (
        <Panel judul="Kehadiran per jam pelajaran" jumlah={siswa.length} tanpaPadding>
          <div className="divide-y divide-slate-100 md:hidden">
            {siswa.length === 0 && <KosongTenang>Belum ada siswa di kelas ini.</KosongTenang>}
            {siswa.map((s) => (
              <article key={s.id} className="min-w-0 space-y-3 p-4">
                <NamaAvatar nama={s.nama} keterangan={s.nis} href={`/siswa/${s.id}`} />
                <div className="flex min-w-0 flex-wrap gap-2">
                  {jadwal.map((j) => {
                    const st = peta.get(`${s.id}|${j.id}`);
                    return (
                      <span key={j.id} className="inline-flex min-w-0 items-center gap-1 text-xs text-slate-500">
                        <span className="truncate">Jam {jamPel(j)}</span>
                        {st ? <TeksNada nada={NADA[st]}>{st}</TeksNada> : "–"}
                      </span>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
          <div className="hidden md:block">
            <Tabel>
            <thead>
              <tr>
                <th>Siswa</th>
                {jadwal.map((j) => <th key={j.id} className="text-center" title={j.mapel.nama}>Jam {jamPel(j)}</th>)}
              </tr>
            </thead>
            <tbody>
              {siswa.length === 0 && <tr><td colSpan={jadwal.length + 1}><KosongTenang>Belum ada siswa di kelas ini.</KosongTenang></td></tr>}
              {siswa.map((s) => (
                <tr key={s.id}>
                  <td><NamaAvatar nama={s.nama} href={`/siswa/${s.id}`} /></td>
                  {jadwal.map((j) => {
                    const st = peta.get(`${s.id}|${j.id}`);
                    return <td key={j.id} className="text-center">{st ? <TeksNada nada={NADA[st]}>{st}</TeksNada> : "–"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
            </Tabel>
          </div>
        </Panel>
      )}

      <Panel judul={`Rekap bulanan kelas ${kelas.nama}`} aksi={<TautanTombol href={tautanRekap} download prefetch={false} varian="garis">Unduh Excel</TautanTombol>}>
        <p className="text-sm text-slate-500">Jumlah hadir, sakit, izin, dan alpa setiap siswa dalam format Excel.</p>
      </Panel>
    </div>
  );
}
