/**
 * Akun uji tersimpan: hanya untuk pengembangan (Expo Go / ekspor web uji), tidak ada di APK rilis.
 * Yang disimpan adalah token sesi dari server (terenkripsi), BUKAN kata sandi.
 * Daftar nama/peran di AsyncStorage; tiap token di SecureStore dengan kuncinya sendiri.
 * Selain itu, EXPO_PUBLIC_AKUN_UJI_DAFTAR (dibuat skrip uji di komputer, berisi token untuk server lokal)
 * langsung menyediakan satu akun per peran tanpa perlu masuk satu per satu.
 */
import { bacaJson, bacaRahasia, simpanJson, simpanRahasia } from "./penyimpanan";
import type { Peran } from "./tipe";

export const AKUN_UJI_AKTIF = __DEV__ || process.env.EXPO_PUBLIC_AKUN_UJI === "1";

export type AkunUji = { id: string; nama: string; username: string; peran: Peran; alamat: string; ket?: string; bawaan?: boolean };

type AkunBawaan = Omit<AkunUji, "alamat" | "bawaan"> & { token: string };
const BAWAAN: AkunBawaan[] = (() => {
  if (!AKUN_UJI_AKTIF || !process.env.EXPO_PUBLIC_AKUN_UJI_DAFTAR) return [];
  try { return JSON.parse(process.env.EXPO_PUBLIC_AKUN_UJI_DAFTAR) as AkunBawaan[]; } catch { return []; }
})();
const ALAMAT_UJI = process.env.EXPO_PUBLIC_ALAMAT_SERVER ?? "";

const KUNCI_DAFTAR = "akun_uji_v1";
const kunciToken = (id: string) => `akun_uji_token_${id.replace(/[^A-Za-z0-9._-]/g, "_")}`;

export async function daftarAkunUji(): Promise<AkunUji[]> {
  if (!AKUN_UJI_AKTIF) return [];
  const tersimpan = (await bacaJson<AkunUji[]>(KUNCI_DAFTAR)) ?? [];
  const bawaan = BAWAAN.filter((b) => !tersimpan.some((t) => t.id === b.id))
    .map(({ token: _t, ...a }) => ({ ...a, alamat: ALAMAT_UJI, bawaan: true }));
  return [...bawaan, ...tersimpan];
}

export async function simpanAkunUji(akun: AkunUji, token: string) {
  if (!AKUN_UJI_AKTIF) return;
  const daftar = ((await bacaJson<AkunUji[]>(KUNCI_DAFTAR)) ?? []).filter((a) => !(a.id === akun.id && a.alamat === akun.alamat));
  await simpanRahasia(kunciToken(akun.id), token);
  await simpanJson(KUNCI_DAFTAR, [...daftar, akun].sort((a, b) => a.peran.localeCompare(b.peran) || a.nama.localeCompare(b.nama)));
}

export async function tokenAkunUji(id: string) {
  if (!AKUN_UJI_AKTIF) return null;
  return (await bacaRahasia(kunciToken(id))) ?? BAWAAN.find((b) => b.id === id)?.token ?? null;
}

export async function hapusAkunUji(id: string) {
  await simpanRahasia(kunciToken(id), null);
  await simpanJson(KUNCI_DAFTAR, ((await bacaJson<AkunUji[]>(KUNCI_DAFTAR)) ?? []).filter((a) => a.id !== id));
}
