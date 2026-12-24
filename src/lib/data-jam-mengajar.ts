import "server-only";
import { db } from "./db";
import { daftarLibur } from "./data-libur";
import {
  dihitungSejak,
  hitungJamMengajar,
  type AturSemester,
  type Semester,
} from "./jam-mengajar";
import { hariMasuk } from "./libur";
import { dariDbDate, keDbDate } from "./waktu";

/** Tanggal jurnal pertama di aplikasi */
export async function mulaiJurnal() {
  const p = await db.pertemuan.findFirst({ orderBy: { tanggal: "asc" }, select: { tanggal: true } });
  return p ? dariDbDate(p.tanggal) : null;
}

export async function ringkasanJamMengajar(semesterPenuh: Semester, hariIni: string, atur: AturSemester) {
  const semester = dihitungSejak(semesterPenuh, await mulaiJurnal());
  const pengguna = await db.pengguna.findMany({
    where: {
      aktif: true,
      peran: { in: ["GURU", "KEPALA"] },
      OR: [
        { jadwal: { some: {} } },
        { pertemuanDiisi: { some: {} } },
      ],
    },
    select: {
      id: true,
      nama: true,
      jadwal: {
        select: { guruId: true, hari: true, jamMulai: true, jamSelesai: true },
      },
      pertemuanDiisi: {
        where: {
          tanggal: {
            gte: keDbDate(semester.dari),
            lte: keDbDate(hariIni < semester.sampai ? hariIni : semester.sampai),
          },
        },
        select: {
          guruId: true,
          tanggal: true,
          jamMulai: true,
          jamSelesai: true,
          pengganti: true,
        },
      },
    },
    orderBy: { nama: "asc" },
  });

  const hasil = hitungJamMengajar(
    semester,
    hariIni,
    pengguna.map(({ id, nama }) => ({ id, nama })),
    pengguna.flatMap((g) => g.jadwal),
    pengguna.flatMap((g) => g.pertemuanDiisi.map((p) => ({
      ...p,
      tanggal: dariDbDate(p.tanggal),
    }))),
    atur.kuota,
    hariMasuk(await daftarLibur()),
  );

  return { semester, ...hasil };
}
