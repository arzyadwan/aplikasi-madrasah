import "server-only";
import { db } from "./db";
import {
  hitungJamMengajar,
  type AturSemester,
  type Semester,
} from "./jam-mengajar";
import { dariDbDate, keDbDate } from "./waktu";

export async function ringkasanJamMengajar(semester: Semester, hariIni: string, atur: AturSemester) {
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
        select: { guruId: true, jamMulai: true, jamSelesai: true },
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
  );

  return { semester, ...hasil };
}
