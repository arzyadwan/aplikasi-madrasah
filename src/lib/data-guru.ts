import "server-only";
import type { Prisma } from "@prisma/client";
import { hitungStatus } from "./buku";
import { jumlahTatapMuka } from "./data-buku";
import { db } from "./db";
import { daftarLibur, liburTanggal } from "./data-libur";
import { liburPada } from "./libur";
import { daftarIstirahat } from "./jam-pelajaran";
import { materiTerakhir } from "./data-tambahan";
import { pilihanMapelPengganti } from "./mapel-pengganti";
import { dariDbDate, formatTanggal, keDbDate, nomorHari, pekanSekolah } from "./waktu";
import type { DataHariIni, ItemJadwal } from "./tipe";

const includeJadwal = (tanggal: string) =>
  ({
    kelas: {
      select: {
        id: true,
        nama: true,
        siswa: { where: { aktif: true }, select: { id: true, nama: true, nis: true, jk: true }, orderBy: { nama: "asc" } },
      },
    },
    mapel: { select: { id: true, nama: true } },
    guru: { select: { id: true, nama: true } },
    pertemuan: {
      where: { tanggal: keDbDate(tanggal) },
      include: { guru: { select: { nama: true } }, mapel: { select: { id: true, nama: true } }, absensi: true },
    },
  }) satisfies Prisma.JadwalInclude;

type JadwalLengkap = Prisma.JadwalGetPayload<{ include: ReturnType<typeof includeJadwal> }>;

export async function petaJam(): Promise<Map<number, { mulai: string; selesai: string }>> {
  const jam = await db.jamPelajaran.findMany();
  return new Map(jam.map((j) => [j.jamKe, { mulai: j.mulai, selesai: j.selesai }]));
}

/** Istirahat dalam sehari, untuk aplikasi HP. */
export const istirahatSehari = async () => daftarIstirahat(await db.jamPelajaran.findMany({ select: { jamKe: true, mulai: true, selesai: true }, orderBy: { jamKe: "asc" } }));

export function teksWaktu(peta: Map<number, { mulai: string; selesai: string }>, a: number, b: number) {
  const m = peta.get(a)?.mulai;
  const s = peta.get(b)?.selesai;
  return m && s ? `${m}–${s}` : "";
}

function keItem(j: JadwalLengkap, penggunaId: string, peta: Map<number, { mulai: string; selesai: string }>): ItemJadwal {
  const p = j.pertemuan[0];
  return {
    id: j.id,
    hari: j.hari,
    jamMulai: j.jamMulai,
    jamSelesai: j.jamSelesai,
    waktu: teksWaktu(peta, j.jamMulai, j.jamSelesai),
    kelas: { id: j.kelas.id, nama: j.kelas.nama },
    mapel: j.mapel,
    guru: j.guru,
    milikSaya: j.guruId === penggunaId,
    siswa: j.kelas.siswa,
    pertemuan: p
      ? {
          id: p.id,
          idKlien: p.idKlien,
          materi: p.materi,
          kd: p.kd,
          catatan: p.catatan,
          namaGuru: p.guru.nama,
          guruId: p.guruId,
          pengganti: p.pengganti,
          mapel: p.mapel,
          diperiksa: !!p.diperiksaPada,
          absensi: Object.fromEntries(p.absensi.map((a) => [a.siswaId, { status: a.status, keterangan: a.keterangan }])),
        }
      : null,
  };
}

/** Jadwal mengajar guru pada tanggal tertentu (beserta daftar siswa dan isian yang sudah ada) */
export async function dataHariIni(penggunaId: string, tanggal: string, tambahanJadwalId?: string): Promise<DataHariIni> {
  const hari = nomorHari(tanggal);
  const peta = await petaJam();
  const where: Prisma.JadwalWhereInput = tambahanJadwalId
    ? { hari, OR: [{ guruId: penggunaId }, { id: tambahanJadwalId }] }
    : { hari, guruId: penggunaId };
  const [libur, semuaJadwal] = await Promise.all([
    liburTanggal(tanggal),
    db.jadwal.findMany({ where, include: includeJadwal(tanggal), orderBy: [{ jamMulai: "asc" }] }),
  ]);
  // Saat libur tidak ada jadwal yang ditagih; yang terlanjur diisi tetap tampil
  const jadwal = libur ? semuaJadwal.filter((j) => j.pertemuan.length) : semuaJadwal;
  const gantian = new Map(await Promise.all(jadwal.filter((j) => j.guruId !== penggunaId)
    .map(async (j) => [j.id, await pilihanPengganti(penggunaId, j)] as const)));
  const pasangan = jadwal.flatMap((j) => [j.mapelId, ...(gantian.get(j.id)?.pilihan.map((m) => m.id) ?? [])].map((mapelId) => ({ kelasId: j.kelasId, mapelId })));
  const [lalu, tatapMuka, sehari] = await Promise.all([
    materiTerakhir(pasangan, tanggal),
    jumlahTatapMuka(pasangan, tanggal),
    // Pelajaran lain di kelas yang sama hari ini, untuk nomor tatap muka
    db.jadwal.findMany({
      where: { hari, kelasId: { in: jadwal.map((j) => j.kelasId) } },
      select: { kelasId: true, mapelId: true, jamMulai: true, pertemuan: { where: { tanggal: keDbDate(tanggal) }, select: { mapelId: true } } },
    }),
  ]);
  const info = (j: JadwalLengkap, mapelId: string) => ({
    materiLalu: lalu.get(`${j.kelasId}|${mapelId}`) ?? null,
    tatapMukaKe: (tatapMuka.get(`${j.kelasId}|${mapelId}`) ?? 0) + 1
      + sehari.filter((x) => x.kelasId === j.kelasId && x.jamMulai < j.jamMulai && (x.pertemuan[0]?.mapelId ?? x.mapelId) === mapelId).length,
  });
  return {
    tanggal,
    tanggalTeks: formatTanggal(tanggal),
    penggunaId,
    libur: libur?.nama ?? null,
    jadwal: jadwal.map((j) => {
      const ganti = gantian.get(j.id);
      return {
        ...keItem(j, penggunaId, peta), ...info(j, j.mapelId),
        ...(ganti && { pengganti: { awal: ganti.awal, pilihan: ganti.pilihan.map((m) => ({ ...m, ...info(j, m.id) })) } }),
      };
    }),
  };
}

/** Jadwal mengajar sepekan, untuk tab Jadwal di aplikasi HP. */
export async function jadwalSepekan(penggunaId: string, tanggal: string) {
  const [peta, libur, jadwal] = await Promise.all([
    petaJam(),
    daftarLibur(),
    db.jadwal.findMany({
      where: { guruId: penggunaId }, orderBy: { jamMulai: "asc" },
      select: { id: true, hari: true, jamMulai: true, jamSelesai: true, kelas: { select: { nama: true } }, mapel: { select: { nama: true } } },
    }),
  ]);
  return pekanSekolah(tanggal).map((t) => ({
    tanggal: t,
    libur: liburPada(libur, t)?.nama ?? null,
    jadwal: jadwal.filter((j) => j.hari === nomorHari(t))
      .map((j) => ({ id: j.id, waktu: teksWaktu(peta, j.jamMulai, j.jamSelesai), kelas: j.kelas.nama, mapel: j.mapel.nama })),
  }));
}

/** Mapel yang bisa diajarkan seorang guru saat menggantikan jadwal guru lain. */
export async function pilihanPengganti(penggunaId: string, jadwal: { kelasId: string; mapelId: string }) {
  const [jadwalSaya, semua] = await Promise.all([
    db.jadwal.findMany({ where: { guruId: penggunaId }, select: { kelasId: true, mapelId: true } }),
    db.mapel.findMany({ select: { id: true, nama: true }, orderBy: [{ urutan: "asc" }, { nama: "asc" }] }),
  ]);
  return pilihanMapelPengganti({ mapelJadwal: semua.find((m) => m.id === jadwal.mapelId)!, kelasId: jadwal.kelasId, jadwalSaya, semua });
}

/** Semua jadwal pada tanggal tertentu, untuk guru pengganti / wali kelas. Saat libur hanya yang terlanjur diisi. */
export async function semuaJadwalTanggal(tanggal: string, filter: Prisma.JadwalWhereInput = {}) {
  const peta = await petaJam();
  const jadwal = await db.jadwal.findMany({
    where: { hari: nomorHari(tanggal), ...((await liburTanggal(tanggal)) && { pertemuan: { some: { tanggal: keDbDate(tanggal) } } }), ...filter },
    include: {
      kelas: { select: { id: true, nama: true } },
      mapel: { select: { id: true, nama: true } },
      guru: { select: { id: true, nama: true } },
      pertemuan: {
        where: { tanggal: keDbDate(tanggal) },
        select: { id: true, guru: { select: { nama: true } }, mapel: { select: { id: true, nama: true } }, pengganti: true, diperiksaPada: true,
          absensi: { select: { status: true } } },
      },
    },
    orderBy: [{ jamMulai: "asc" }, { kelas: { tingkat: "asc" } }, { kelas: { nama: "asc" } }],
  });
  return jadwal.map((j) => ({
    id: j.id,
    jamMulai: j.jamMulai,
    jamSelesai: j.jamSelesai,
    waktu: teksWaktu(peta, j.jamMulai, j.jamSelesai),
    kelas: j.kelas,
    mapel: j.mapel,
    guru: j.guru,
    pertemuan: j.pertemuan[0]
      ? {
          id: j.pertemuan[0].id,
          namaGuru: j.pertemuan[0].guru.nama,
          pengganti: j.pertemuan[0].pengganti,
          /** Yang benar-benar diajarkan; bisa berbeda dari jadwal bila diisi pengganti */
          mapel: j.pertemuan[0].mapel,
          diperiksa: !!j.pertemuan[0].diperiksaPada,
          rekap: hitungStatus(j.pertemuan[0].absensi.map((a) => a.status)),
        }
      : null,
  }));
}

export { dariDbDate, hitungStatus };
