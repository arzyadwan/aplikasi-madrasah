import { NextResponse } from "next/server";
import { penggunaApi, tangani } from "@/lib/api";
import { bukuAbsen } from "@/lib/data-buku";
import { tanggalLokal } from "@/lib/waktu";

/** Buku absen semester berjalan untuk kelas dan mapel yang diajar guru */
export const GET = tangani(async (req: Request) => {
  const u = await penggunaApi(req, ["GURU", "KEPALA"]);
  const q = new URL(req.url).searchParams;
  return NextResponse.json({ ok: true, ...(await bukuAbsen(u.id, tanggalLokal(), q.get("kelas"), q.get("mapel"))) });
});
