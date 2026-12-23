import { NextResponse } from "next/server";
import { GalatApi, penggunaApi, tangani } from "@/lib/api";
import { riwayatGuru } from "@/lib/data-mobile";
import { tanggalLokal } from "@/lib/waktu";

export const GET = tangani(async (req: Request) => {
  const u = await penggunaApi(req);
  const bulan = new URL(req.url).searchParams.get("bulan");
  if (bulan !== null && !/^20\d{2}-(0[1-9]|1[0-2])$/.test(bulan)) throw new GalatApi(400, "Bulan tidak valid.");
  return NextResponse.json({ ok: true, riwayat: await riwayatGuru(u.id, tanggalLokal(), bulan ?? undefined) });
});
