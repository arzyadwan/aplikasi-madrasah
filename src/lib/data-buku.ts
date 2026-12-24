import "server-only";
import { ABSENSI_BERNAMA, hitungStatus, persenHadir, semesterDari, siswaTidakHadir } from "./buku";
import { petaJam, teksWaktu } from "./data-guru";
import { db } from "./db";
import { dariDbDate, keDbDate } from "./waktu";

type Pilihan = { kelasId: string; kelas: string; mapelId: string; mapel: string };

/** Kelas dan mapel yang diajar guru menurut jadwal tetap. */
export async function pilihanBuku(guruId: string): Promise<Pilihan[]> {
  const jadwal = await db.jadwal.findMany({
    where: { guruId },
    distinct: ["kelasId", "mapelId"],
    select: { kelasId: true, mapelId: true, kelas: { select: { nama: true, tingkat: true } }, mapel: { select: { nama: true, urutan: true } } },
  });
  return jadwal
    .sort((a, b) => a.mapel.urutan - b.mapel.urutan || a.kelas.tingkat - b.kelas.tingkat || a.kelas.nama.localeCompare(b.kelas.nama))
    .map((j) => ({ kelasId: j.kelasId, kelas: j.kelas.nama, mapelId: j.mapelId, mapel: j.mapel.nama }));
}

/** Buku absen satu kelas dan mapel selama semester berjalan. Hanya kelas yang diajar guru ini yang bisa dibuka. */
export async function bukuAbsen(guruId: string, tanggal: string, kelasId: string | null, mapelId: string | null) {
  const pilihan = await pilihanBuku(guruId);
  const semester = semesterDari(tanggal);
  const aktif = pilihan.find((p) => p.kelasId === kelasId && p.mapelId === mapelId) ?? pilihan[0] ?? null;
  const info = { pilihan, aktif, semester: semester.ke, tahunAjaran: semester.tahunAjaran };
  if (!aktif) return { ...info, pertemuan: [], siswa: [] };

  const [peta, pertemuan, siswa] = await Promise.all([
    petaJam(),
    db.pertemuan.findMany({
      where: { kelasId: aktif.kelasId, mapelId: aktif.mapelId, tanggal: { gte: keDbDate(semester.mulai), lte: keDbDate(tanggal) } },
      select: {
        id: true, tanggal: true, jamMulai: true, jamSelesai: true, materi: true, kd: true, catatan: true, pengganti: true, catatanKepala: true,
        diperiksaPada: true, guru: { select: { nama: true } }, absensi: { select: { siswaId: true, ...ABSENSI_BERNAMA.select } },
      },
      orderBy: [{ tanggal: "asc" }, { jamMulai: "asc" }],
    }),
    db.siswa.findMany({ where: { kelasId: aktif.kelasId, aktif: true }, select: { id: true, nama: true, nis: true }, orderBy: { nama: "asc" } }),
  ]);
  const absensi = pertemuan.map((p) => new Map(p.absensi.map((a) => [a.siswaId, a])));
  return {
    ...info,
    pertemuan: pertemuan.map((p, i) => ({
      id: p.id, ke: i + 1, tanggal: dariDbDate(p.tanggal), jamMulai: p.jamMulai, jamSelesai: p.jamSelesai, waktu: teksWaktu(peta, p.jamMulai, p.jamSelesai), materi: p.materi, kd: p.kd,
      catatan: p.catatan, namaGuru: p.guru.nama, pengganti: p.pengganti, diperiksa: !!p.diperiksaPada, catatanKepala: p.catatanKepala,
      kelas: aktif.kelas, mapel: aktif.mapel, rekap: hitungStatus(p.absensi.map((a) => a.status)), tidakHadir: siswaTidakHadir(p.absensi),
    })),
    siswa: siswa.map((s) => {
      const catatan = absensi.map((a) => a.get(s.id));
      return {
        ...s,
        // Sejajar dengan `pertemuan`; null = belum tercatat pada tatap muka itu
        status: catatan.map((a) => a?.status ?? null),
        keterangan: Object.fromEntries(catatan.flatMap((a, i) => (a?.keterangan ? [[i + 1, a.keterangan]] : []))),
        persen: persenHadir(catatan.map((a) => a?.status)),
      };
    }),
  };
}

/** Jumlah tatap muka yang sudah tercatat semester ini, per "kelasId|mapelId". */
export async function jumlahTatapMuka(pasangan: { kelasId: string; mapelId: string }[], tanggal: string) {
  if (!pasangan.length) return new Map<string, number>();
  const data = await db.pertemuan.groupBy({
    by: ["kelasId", "mapelId"],
    where: {
      tanggal: { gte: keDbDate(semesterDari(tanggal).mulai), lt: keDbDate(tanggal) },
      OR: pasangan.map((p) => ({ kelasId: p.kelasId, mapelId: p.mapelId })),
    },
    _count: true,
  });
  return new Map(data.map((d) => [`${d.kelasId}|${d.mapelId}`, d._count]));
}
