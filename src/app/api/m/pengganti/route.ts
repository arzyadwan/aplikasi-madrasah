import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { penggunaApi, tangani } from "@/lib/api";
import { semuaJadwalTanggal } from "@/lib/data-guru";
import { keDbDate, tanggalLokal } from "@/lib/waktu";

export const GET = tangani(async (req: Request) => {
  const u = await penggunaApi(req, ["GURU", "KEPALA"]);
  const tanggal = tanggalLokal();
  const [jadwal, absensi] = await Promise.all([
    semuaJadwalTanggal(tanggal),
    db.absensiGuru.findMany({ where: { tanggal: keDbDate(tanggal) }, select: { penggunaId: true, status: true } }),
  ]);
  const status = new Map(absensi.map((a) => [a.penggunaId, a.status]));
  return NextResponse.json({
    ok: true,
    jadwal: jadwal.filter((j) => j.guru.id !== u.id).map((j) => ({
      ...j,
      statusGuru: status.get(j.guru.id) ?? null,
    })),
  });
});
