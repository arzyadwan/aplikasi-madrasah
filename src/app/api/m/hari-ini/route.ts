import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { penggunaApi, tangani } from "@/lib/api";
import { dataHariIni, istirahatSehari, jadwalSepekan } from "@/lib/data-guru";
import { keDbDate, tanggalLokal } from "@/lib/waktu";

/** Jadwal hari ini + daftar siswa (disimpan di HP untuk dipakai offline), jadwal sepekan, dan status absen saya */
export const GET = tangani(async (req: Request) => {
  const u = await penggunaApi(req);
  const jadwalId = new URL(req.url).searchParams.get("jadwal") ?? undefined;
  const tanggal = tanggalLokal();
  const [data, a, sepekan, istirahat] = await Promise.all([
    dataHariIni(u.id, tanggal, jadwalId),
    db.absensiGuru.findUnique({ where: { penggunaId_tanggal: { penggunaId: u.id, tanggal: keDbDate(tanggal) } } }),
    jadwalSepekan(u.id, tanggal),
    istirahatSehari(),
  ]);
  return NextResponse.json({
    ok: true,
    data,
    absenSaya: a ? {
      id: a.id, status: a.status, waktuMasuk: a.waktuMasuk.toISOString(), jarakMeter: a.jarakMeter,
      dalamRadius: a.dalamRadius, keterangan: a.keterangan, adaFoto: !!a.fotoPath,
    } : null,
    sepekan,
    istirahat,
  });
});
