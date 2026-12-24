import { Lencana } from "./ui";
import { liburTanggal } from "@/lib/data-libur";

/** Penanda di samping judul halaman bila tanggal yang dibuka adalah hari libur. */
export async function TandaLibur({ tanggal }: { tanggal: string }) {
  const libur = await liburTanggal(tanggal);
  return libur && <Lencana nada="kuning">Libur: {libur.nama}</Lencana>;
}
