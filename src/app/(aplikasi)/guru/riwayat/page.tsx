import { BarProgres, KepalaHalaman, KosongTenang, Lencana, Panel, TautanTombol } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hitungStatus } from "@/lib/data-guru";
import { mulaiJurnal } from "@/lib/data-jam-mengajar";
import { daftarLibur } from "@/lib/data-libur";
import { hariMasuk } from "@/lib/libur";
import { aturDariPengaturan, dihitungSejak, hitungGuruJamMengajar, semesterDari, targetSampaiHariIni } from "@/lib/jam-mengajar";
import { dariDbDate, formatTanggal, keDbDate, tambahHari, tanggalLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Riwayat" };

export default async function HalamanRiwayat() {
  const u = await wajibLogin();
  const hariIni = tanggalLokal();
  const atur = aturDariPengaturan(await db.pengaturan.findUnique({ where: { id: 1 } }));
  const semester = dihitungSejak(semesterDari(hariIni, atur), await mulaiJurnal());
  const [jadwalJam, pertemuanJam, daftar] = await Promise.all([
    db.jadwal.findMany({ where: { guruId: u.id }, select: { guruId: true, hari: true, jamMulai: true, jamSelesai: true } }),
    db.pertemuan.findMany({
      where: { guruId: u.id, tanggal: { gte: keDbDate(semester.dari), lte: keDbDate(hariIni < semester.sampai ? hariIni : semester.sampai) } },
      select: { guruId: true, tanggal: true, jamMulai: true, jamSelesai: true, pengganti: true },
    }),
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
  const masuk = hariMasuk(await daftarLibur());
  const jamMengajar = hitungGuruJamMengajar(semester, hariIni, { id: u.id, nama: u.nama }, jadwalJam, pertemuanJam.map((p) => ({ ...p, tanggal: dariDbDate(p.tanggal) })), atur.kuota, masuk);

  const capaian = jamMengajar.jpSeharusnya ? Math.round((jamMengajar.terlaksana * 100) / jamMengajar.jpSeharusnya) : null;
  const targetJp = targetSampaiHariIni(semester, hariIni, atur.kuota, masuk);

  return (
    <div className="space-y-4">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Riwayat mengajar" }]} judul="Riwayat mengajar" keterangan={`30 hari terakhir · ${daftar.length} pertemuan`} />
      {(jamMengajar.jpPerMinggu > 0 || jamMengajar.terlaksana > 0) && <Panel judul="Jam mengajar semester ini" keterangan={`Dihitung sejak ${formatTanggal(semester.dari, false)}, jadwal ${jamMengajar.jpPerMinggu} JP per pekan`}>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm">Terlaksana <b className="tabular-nums">{jamMengajar.terlaksana}</b> dari {jamMengajar.jpSeharusnya} JP menurut jadwal</p>
            <p className="font-semibold tabular-nums">{capaian == null ? "–" : `${capaian}%`}</p>
          </div>
          <BarProgres segmen={[{ nilai: capaian ?? 0, nada: "hijau" }]} />
          {targetJp > 0 && <p className="text-xs text-slate-500">
            {jamMengajar.status === "memenuhi" ? `Kuota ${atur.kuota} JP per pekan terpenuhi.`
              : jamMengajar.status === "jadwal" ? `Jadwal Anda di bawah kuota ${atur.kuota} JP per pekan.`
              : `Kuota ${atur.kuota} JP per pekan belum terpenuhi: ${jamMengajar.terlaksana} dari ${targetJp} JP.`}
          </p>}
        </div>
      </Panel>}
      {daftar.length === 0 && <Panel judul="Jurnal mengajar"><KosongTenang>Belum ada jurnal.</KosongTenang></Panel>}
      <ul className="grid items-start gap-3 xl:grid-cols-2">
        {daftar.map((p) => {
          const r = hitungStatus(p.absensi.map((a) => a.status));
          const tgl = dariDbDate(p.tanggal);
          return (
            <li key={p.id}>
              <Panel judul={`${p.mapel.nama} · ${p.kelas.nama}${p.pengganti ? " (pengganti)" : ""}`} keterangan={`${formatTanggal(tgl)} · jam ke-${p.jamMulai}–${p.jamSelesai}`} aksi={p.diperiksaPada ? (
                  <Lencana nada="hijau">Diperiksa</Lencana>
                ) : (
                  <Lencana>Belum diperiksa</Lencana>
                )}>
              <p className="mt-1 text-sm">{p.materi}</p>
              {p.kd && <p className="text-xs text-slate-500">KD: {p.kd}</p>}
              <p className="mt-1 text-xs text-slate-500">H {r.H} · S {r.S} · I {r.I} · A {r.A}</p>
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
