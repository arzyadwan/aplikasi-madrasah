import { useSyncExternalStore } from "react";

// Jumlah jurnal dari semua tanggal yang belum diperiksa, untuk angka di menu bawah
let jumlah = 0;
const pendengar = new Set<() => void>();

export function aturBelumDiperiksa(n: number) {
  if (n === jumlah) return;
  jumlah = n;
  pendengar.forEach((f) => f());
}

export function useBelumDiperiksa() {
  return useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => jumlah, () => jumlah);
}
