import "server-only";
import { cache } from "react";
import { db } from "./db";
import { liburPada, type Libur } from "./libur";
import { dariDbDate } from "./waktu";

export const daftarLibur = cache(async (): Promise<Libur[]> => {
  const data = await db.hariLibur.findMany({ orderBy: { dari: "asc" } });
  return data.map((l) => ({ id: l.id, nama: l.nama, dari: dariDbDate(l.dari), sampai: dariDbDate(l.sampai) }));
});

export const liburTanggal = async (tanggal: string) => liburPada(await daftarLibur(), tanggal) ?? null;
