import { BarProgres, KepalaHalaman, KosongTenang, Lencana, Panel, TautanTombol } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hitungStatus } from "@/lib/data-guru";
import { tanggalTutup } from "@/lib/data-pengaturan";
import { jamPegawai } from "@/lib/data-rekap-pegawai";
import { bulanDibuka } from "@/lib/periode";
import { dariDbDate, formatRentang, formatTanggal, keDbDate, namaBulan, tambahHari, tanggalLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Riwayat" };

export default async function HalamanRiwayat() {
  const u = await wajibLogin();
  const hariIni = tanggalLokal();
  const bulan = bulanDibuka(hariIni, await tanggalTutup());
  const [jam, daftar] = await Promise.all([
    jamPegawai(bulan, u),
    db.pertemuan.findMany({
      where: { guruId: u.id, tanggal: { gte: keDbDate(tambahHari(hariIni, -30)) } },
      include: {
        kelas: { select: { nama: true } },
        mapel: { select: { nama: true } },
        absensi: { select: { status: true } },
        diperiksaOleh: { select: { nama: true } },
      },
      orderBy: [{ tanggal: "desc" }, { jamMulai: "asc" }],
    }),
  ]);
  const capaian = jam.persen == null ? null : Math.round(jam.persen * 100);

  return (
    <div className="space-y-4">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Riwayat mengajar" }]} judul="Riwayat mengajar" keterangan={`30 hari terakhir, ${daftar.length} pertemuan`} />
      {(jam.jplSeharusnya || jam.jplJumlah) ? <Panel judul={`Jam mengajar ${namaBulan(bulan)}`} keterangan={formatRentang(jam.awal, jam.akhir)}>
        <div className="space-y-2">
          {jam.jplSeharusnya ? <>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm">Terlaksana <b className="tabular-nums">{jam.jplTerlaksana}</b> dari {jam.jplSeharusnya} jam yang seharusnya sebulan</p>
              <p className="font-semibold tabular-nums">{Math.min(100, Math.round(((jam.jplTerlaksana ?? 0) * 100) / jam.jplSeharusnya))}%</p>
            </div>
            <BarProgres segmen={[{ nilai: Math.min(100, ((jam.jplTerlaksana ?? 0) * 100) / jam.jplSeharusnya), nada: "hijau" }]} />
            {jam.kurang && <p className="text-xs text-slate-500">{jam.berjalan ? `Sampai kemarin seharusnya sudah ${jam.jplSampaiKini} jam (${capaian}% terlaksana).` : `Kurang ${jam.jplSeharusnya - (jam.jplTerlaksana ?? 0)} jam.`}</p>}
          </> : null}
          {jam.jplMengganti ? <p className="text-sm">Mengganti guru lain <b className="tabular-nums">{jam.jplMengganti}</b> jam, dihitung terpisah</p> : null}
        </div>
      </Panel> : null}
      {daftar.length === 0 && <Panel judul="Jurnal mengajar"><KosongTenang>Belum ada jurnal.</KosongTenang></Panel>}
      <ul className="grid items-start gap-3 xl:grid-cols-2">
        {daftar.map((p) => {
          const r = hitungStatus(p.absensi.map((a) => a.status));
          const tgl = dariDbDate(p.tanggal);
          return (
            <li key={p.id}>
              <Panel judul={`${p.mapel.nama}, ${p.kelas.nama}${p.pengganti ? " (pengganti)" : ""}`} keterangan={`${formatTanggal(tgl)}, jam ke-${p.jamMulai}–${p.jamSelesai}`} aksi={p.diperiksaPada ? (
                  <Lencana nada="hijau">Diperiksa</Lencana>
                ) : (
                  <Lencana>Belum diperiksa</Lencana>
                )}>
              <p className="mt-1 text-sm">{p.materi}</p>
              {p.kd && <p className="text-xs text-slate-500">KD: {p.kd}</p>}
              <p className="mt-1 text-xs text-slate-500">H {r.H}, S {r.S}, I {r.I}, A {r.A}</p>
              {p.catatanKepala && (
                <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
                  Catatan {p.diperiksaOleh?.nama ?? "kepala madrasah"}: {p.catatanKepala}
                </p>
              )}
              <TautanTombol href={`/jurnal/${p.id}`} varian="teks" className="-ml-3.5">Lihat detail</TautanTombol>
              {tgl === hariIni && !p.diperiksaPada && p.jadwalId && (
                <TautanTombol href={`/guru/isi?jadwal=${p.jadwalId}`} varian="teks">Ubah</TautanTombol>
              )}
            </Panel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
