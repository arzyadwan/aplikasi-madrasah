import "server-only";
import { hitungCalon } from "./calon-pengganti";
import { petaJam, teksWaktu } from "./data-guru";
import { liburTanggal } from "./data-libur";
import { db } from "./db";
import { daftarIstirahat, istirahatDiTengah } from "./jam-pelajaran";
import { awalBulan, jamAcuan, keDbDate, nomorHari } from "./waktu";

/** Guru yang ditunjuk operator pada tanggal ini, menurut jadwal yang digantikan. */
export async function penunjukanTanggal(tanggal: string) {
  const daftar = await db.penunjukanPengganti.findMany({
    where: { tanggal: keDbDate(tanggal) }, select: { jadwalId: true, guru: { select: { id: true, nama: true, noHp: true } } },
  });
  return new Map(daftar.map((p) => [p.jadwalId, p.guru]));
}

/**
 * Satu pelajaran yang gurunya tidak masuk, beserta guru yang bisa menggantikannya.
 * null bila tidak perlu pengganti: bukan hari itu, libur, jurnalnya sudah diisi, gurunya tidak tercatat absen, atau jamnya sudah lewat.
 */
export async function calonPengganti(jadwalId: string, tanggal: string) {
  const hari = nomorHari(tanggal), tgl = keDbDate(tanggal);
  const [j, libur, peta] = await Promise.all([
    db.jadwal.findUnique({
      where: { id: jadwalId },
      select: { id: true, hari: true, jamMulai: true, jamSelesai: true, kelasId: true, mapelId: true, guruId: true,
        kelas: { select: { nama: true } }, mapel: { select: { nama: true } }, guru: { select: { nama: true } }, pertemuan: { where: { tanggal: tgl }, select: { id: true } } },
    }),
    liburTanggal(tanggal),
    petaJam(),
  ]);
  if (!j || j.hari !== hari || j.pertemuan.length || libur || (peta.get(j.jamSelesai)?.selesai ?? "99:99") <= jamAcuan(tanggal)) return null;

  const [absen, guru, jadwalPekan, penunjukan, diisi, bulanIni, mapel] = await Promise.all([
    db.absensiGuru.findMany({ where: { tanggal: tgl }, select: { penggunaId: true, status: true } }),
    db.pengguna.findMany({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } }, select: { id: true, nama: true } }),
    db.jadwal.findMany({ select: { hari: true, guruId: true, kelasId: true, mapelId: true, jamMulai: true, jamSelesai: true } }),
    db.penunjukanPengganti.findMany({ where: { tanggal: tgl, jadwalId: { not: j.id } }, select: { guruId: true, jadwal: { select: { jamMulai: true, jamSelesai: true } } } }),
    db.pertemuan.findMany({ where: { tanggal: tgl, pengganti: true }, select: { guruId: true, jamMulai: true, jamSelesai: true } }),
    db.pertemuan.groupBy({ by: ["guruId"], where: { pengganti: true, tanggal: { gte: keDbDate(awalBulan(tanggal)), lte: tgl } }, _count: { _all: true } }),
    db.mapel.findMany({ select: { id: true, nama: true }, orderBy: [{ urutan: "asc" }, { nama: "asc" }] }),
  ]);
  const status = new Map(absen.map((a) => [a.penggunaId, a.status]));
  const alasan = status.get(j.guruId);
  if (!alasan || alasan === "HADIR") return null;

  // Pengganti perlu tahu bila pelajarannya terpotong istirahat
  const istirahat = daftarIstirahat([...peta].map(([jamKe, w]) => ({ jamKe, ...w })).sort((a, b) => a.jamKe - b.jamKe));
  const waktu = [teksWaktu(peta, j.jamMulai, j.jamSelesai), ...istirahatDiTengah(istirahat, j.jamMulai, j.jamSelesai).map((r) => `istirahat ${r.mulai}–${r.selesai}`)];

  return {
    id: j.id, kelas: j.kelas.nama, mapel: j.mapel.nama, guru: j.guru.nama, alasan,
    jamMulai: j.jamMulai, jamSelesai: j.jamSelesai, waktu: waktu.join(", ").replaceAll(":", "."),
    ...hitungCalon({
      sasaran: j, jadwalPekan, mapel,
      guru: guru.map((g) => ({ ...g, absen: status.get(g.id) ?? null })),
      sibuk: [...jadwalPekan.filter((x) => x.hari === hari), ...penunjukan.map((p) => ({ guruId: p.guruId, ...p.jadwal })), ...diisi],
      kaliGanti: new Map(bulanIni.map((x) => [x.guruId, x._count._all])),
    }),
  };
}
export type PelajaranTanpaGuru = NonNullable<Awaited<ReturnType<typeof calonPengganti>>>;
