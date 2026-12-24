import { useSyncExternalStore } from "react";

/** Kabar singkat di bawah layar, bertahan saat berpindah halaman: "Absen IX B terkirim". */
export type IsiKabar = { teks: string; aksi?: { label: string; lakukan: () => void } };

let isi: IsiKabar | null = null;
let pewaktu: ReturnType<typeof setTimeout> | undefined;
let lantai = 0;
const pendengar = new Set<() => void>();
const daftar = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };

/** Tinggi kaki layar di atas tab, supaya kabar tidak menutupi tombolnya. */
export function aturLantai(tinggi: number) {
  lantai = tinggi;
  pendengar.forEach((f) => f());
}

export function tutupKabar() {
  clearTimeout(pewaktu);
  isi = null;
  pendengar.forEach((f) => f());
}

export function kabarkan(teks: string, aksi?: IsiKabar["aksi"]) {
  clearTimeout(pewaktu);
  isi = { teks, aksi };
  pewaktu = setTimeout(tutupKabar, 5000);
  pendengar.forEach((f) => f());
}

export function useKabar() {
  const tinggi = useSyncExternalStore(daftar, () => lantai, () => lantai);
  return { kabar: useSyncExternalStore(daftar, () => isi, () => isi), lantai: tinggi };
}
