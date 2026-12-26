import { useSyncExternalStore } from "react";
import { bacaJson, simpanJson } from "./penyimpanan";

/** Tampilan coba "satu pelajaran, satu kartu". Tersimpan di HP ini saja, dan mati sampai gurunya menyalakan sendiri di Akun. */
const KUNCI = "tampilan_kartu_v1";
let kartu = false;
const pendengar = new Set<() => void>();
const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };

function pakai(nyala: boolean) {
  kartu = nyala;
  pendengar.forEach((f) => f());
}

export async function muatTampilan() {
  pakai((await bacaJson<boolean>(KUNCI)) === true);
}

export async function aturTampilanKartu(nyala: boolean) {
  pakai(nyala);
  await simpanJson(KUNCI, nyala);
}

export const useTampilanKartu = () => useSyncExternalStore(langganan, () => kartu, () => kartu);
