import { NextResponse } from "next/server";
import { GalatApi, penggunaApi, penggunaApiIsian, tangani } from "@/lib/api";
import { bacaBukuNilai, simpanBukuNilai } from "@/lib/data-nilai";

export const GET = tangani(async (req: Request) => {
  const guru = await penggunaApi(req, ["GURU", "KEPALA"]);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await bacaBukuNilai(guru.id, q.get("kelas"), q.get("mapel"), q.get("semester")));
});

export const POST = tangani(async (req: Request) => {
  const guru = await penggunaApiIsian(req);
  if (guru.peran !== "GURU" && guru.peran !== "KEPALA") throw new GalatApi(403, "Anda tidak punya akses.");
  const body: unknown = await req.json().catch(() => null);
  return NextResponse.json(await simpanBukuNilai(guru.id, body));
});
