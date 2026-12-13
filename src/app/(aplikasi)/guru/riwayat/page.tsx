import { BarProgres, KepalaHalaman, KosongTenang, Lencana, Panel, TautanTombol } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hitungStatus } from "@/lib/data-guru";
import { aturDariPengaturan, hitungGuruJamMengajar, semesterDari, targetSampaiHariIni } from "@/lib/jam-mengajar";
import { dariDbDate, formatTanggal, keDbDate, tambahHari, tanggalLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Riwayat" };

export default async function HalamanRiwayat() {
  const u = await wajibLogin();
  const hariIni = tanggalLokal();
  const atur = aturDariPengaturan(await db.pengaturan.findUnique({ where: { id: 1 } }));
  const semester = semesterDari(hariIni, atur);
  const [jadwalJam, pertemuanJam, daftar] = await Promise.all([
    db.jadwal.findMany({ where: { guruId: u.id }, select: { guruId: true, jamMulai: true, jamSelesai: true } }),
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
  const jamMengajar = hitungGuruJamMengajar(semester, hariIni, { id: u.id, nama: u.nama }, jadwalJam, pertemuanJam.map((p) => ({ ...p, tanggal: dariDbDate(p.tanggal) })), atur.kuota);

  const targetJp = targetSampaiHariIni(semester, hariIni, atur.kuota);

  return (
    <div className="space-y-4">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Riwayat mengajar" }]} judul="Riwayat mengajar" keterangan={`30 hari terakhir · ${daftar.length} pertemuan`} />
      {(jamMengajar.jpPerMinggu > 0 || jamMengajar.terlaksana > 0) && <Panel judul="Jam mengajar semester ini" keterangan={`Terjadwal ${jamMengajar.jpPerMinggu} JP/pekan`}>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm">Terlaksana {jamMengajar.terlaksana} / target {targetJp} JP</p>
            <p className="font-semibold tabular-nums">{jamMengajar.persen == null ? "–" : `${jamMengajar.persen}%`}</p>
          </div>
          <BarProgres segmen={[{ nilai: jamMengajar.persen ?? 0, nada: jamMengajar.status === "memenuhi" ? "hijau" : "merah" }]} />
          <p className={`text-xs font-medium ${jamMengajar.status === "memenuhi" ? "text-emerald-700" : "text-red-600"}`}>
            {jamMengajar.status === "memenuhi" ? "Memenuhi kuota" : "Belum memenuhi kuota"}
          </p>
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
