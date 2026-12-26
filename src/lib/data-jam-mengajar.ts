import "server-only";
import { db } from "./db";
import { dariDbDate } from "./waktu";

/** Tanggal jurnal pertama di aplikasi */
export async function mulaiJurnal() {
  const p = await db.pertemuan.findFirst({ orderBy: { tanggal: "asc" }, select: { tanggal: true } });
  return p ? dariDbDate(p.tanggal) : null;
}
