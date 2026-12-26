import "server-only";
import { cache } from "react";
import { db } from "./db";
import { TUTUP_BAWAAN } from "./periode";

/** Tanggal terakhir yang masuk hitungan rekap bulanan */
export const tanggalTutup = cache(async () => (await db.pengaturan.findUnique({ where: { id: 1 }, select: { tanggalTutup: true } }))?.tanggalTutup ?? TUTUP_BAWAAN);
