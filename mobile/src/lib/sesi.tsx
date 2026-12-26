import Constants from "expo-constants";
import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { aturKoneksi, aturSaatTidakSah, GalatJaringan, GalatServer, minta, rapikanAlamat } from "./api";
import { hapusAkunUji, simpanAkunUji, tokenAkunUji, type AkunUji } from "./akun-uji";
import { isiAntrean, kosongkanAntrean, muatAntrean, titipAntrean, pulihkanAntrean } from "./antrean";
import { bacaJson, bacaRahasia, hapus, simpanJson, simpanRahasia } from "./penyimpanan";
import { muatTampilan } from "./tampilan";
import type { Saya } from "./tipe";

const KUNCI_TOKEN = "token";
const KUNCI_ALAMAT = "alamat_server";
const KUNCI_SAYA = "saya";

type NilaiSesi = {
  memuat: boolean;
  alamat: string;
  token: string | null;
  saya: Saya | null;
  pesanMasuk: string | null;
  masuk: (alamat: string, username: string, sandi: string) => Promise<void>;
  keluar: () => Promise<void>;
  perbaruiSaya: () => Promise<void>;
  gantiToken: (t: string) => Promise<void>;
  /** Mode uji: pindah ke akun uji tersimpan tanpa mengetik sandi */
  pakaiAkunUji: (akun: AkunUji) => Promise<void>;
};

const KonteksSesi = createContext<NilaiSesi | null>(null);

export function useSesi() {
  const v = use(KonteksSesi);
  if (!v) throw new Error("useSesi harus di dalam <PenyediaSesi>");
  return v;
}

/** Saya yang pasti ada (dipakai di layar setelah login) */
export function useSaya(): Saya {
  const { saya } = useSesi();
  if (!saya) throw new Error("Belum login");
  return saya;
}

/** Alamat server bawaan. Saat uji di HP lewat Expo Go, EXPO_PUBLIC_ALAMAT_SERVER (mis. server lokal di komputer) menimpanya. */
export const ALAMAT_BAWAAN: string = process.env.EXPO_PUBLIC_ALAMAT_SERVER
  || ((Constants.expoConfig?.extra?.alamatServerBawaan as string | undefined) ?? "");

export function PenyediaSesi({ children }: PropsWithChildren) {
  const [memuat, setMemuat] = useState(true);
  const [alamat, setAlamat] = useState(ALAMAT_BAWAAN);
  const [token, setToken] = useState<string | null>(null);
  const [saya, setSaya] = useState<Saya | null>(null);
  const [pesanMasuk, setPesanMasuk] = useState<string | null>(null);

  const keluar = useCallback(async () => {
    const jumlah = isiAntrean().length;
    await simpanRahasia(KUNCI_TOKEN, null);
    await hapus(KUNCI_SAYA, "cache_hari_ini");
    await kosongkanAntrean();
    aturKoneksi(alamat, null);
    setToken(null);
    setSaya(null);
    setPesanMasuk(jumlah ? `${jumlah} isian yang belum terkirim telah dihapus dari HP.` : null);
  }, [alamat]);

  const perbaruiSaya = useCallback(async () => {
    try {
      const s = await minta<Saya>("/api/m/saya");
      setSaya(s);
      await simpanJson(KUNCI_SAYA, s);
    } catch (e) {
      if (!(e instanceof GalatJaringan)) throw e;
    }
  }, []);

  // Saat aplikasi dibuka: pulihkan sesi dari penyimpanan HP (bisa tanpa internet)
  useEffect(() => {
    (async () => {
      const [a, t, s] = await Promise.all([
        bacaJson<string>(KUNCI_ALAMAT), bacaRahasia(KUNCI_TOKEN), bacaJson<Saya>(KUNCI_SAYA),
      ]);
      const al = a ?? ALAMAT_BAWAAN;
      setAlamat(al);
      aturKoneksi(al, t);
      await Promise.all([muatAntrean(), muatTampilan()]);
      if (t && s) {
        setToken(t);
        setSaya(s);
        minta<Saya>("/api/m/saya").then(async (baru) => { setSaya(baru); await simpanJson(KUNCI_SAYA, baru); }).catch(() => {});
      }
      setMemuat(false);
    })();
  }, []);

  // Token ditolak server (kedaluwarsa / kata sandi diganti): keluar
  useEffect(() => {
    if (!saya) return;
    let berjalan = false;
    aturSaatTidakSah(() => {
      if (berjalan) return;
      berjalan = true;
      void (async () => {
        const adaAntrean = isiAntrean().length > 0;
        await titipAntrean(`titipan/${alamat}/${saya.pengguna.id}`);
        await keluar();
        setPesanMasuk(adaAntrean
          ? "Sesi berakhir. Isian yang belum terkirim dapat dipulihkan dengan masuk kembali memakai akun pemilik."
          : "Sesi berakhir. Silakan masuk kembali.");
      })().finally(() => { berjalan = false; });
    });
    return () => aturSaatTidakSah(null);
  }, [keluar, alamat, saya]);

  const masuk = useCallback(async (alamatMasukan: string, username: string, sandi: string) => {
    const al = rapikanAlamat(alamatMasukan);
    const r = await minta<{ token: string }>("/api/m/login", {
      body: { username, password: sandi }, tanpaToken: true, alamatKhusus: al,
    });
    aturKoneksi(al, r.token);
    const s = await minta<Saya>("/api/m/saya");
    await pulihkanAntrean(`titipan/${al}/${s.pengguna.id}`);
    await Promise.all([simpanJson(KUNCI_ALAMAT, al), simpanRahasia(KUNCI_TOKEN, r.token), simpanJson(KUNCI_SAYA, s)]);
    await simpanAkunUji({ id: s.pengguna.id, nama: s.pengguna.nama, username: s.pengguna.username, peran: s.pengguna.peran, alamat: al }, r.token);
    setAlamat(al);
    setToken(r.token);
    setSaya(s);
    setPesanMasuk(null);
  }, []);

  const pakaiAkunUji = useCallback(async (akun: AkunUji) => {
    const t = await tokenAkunUji(akun.id);
    if (!t) { await hapusAkunUji(akun.id); throw new Error("Sesi akun ini sudah tidak ada. Masuk ulang sekali."); }
    let s: Saya;
    try {
      s = await minta<Saya>("/api/m/saya", { alamatKhusus: akun.alamat, tokenKhusus: t });
    } catch (e) {
      if (e instanceof GalatServer && e.status === 401) { await hapusAkunUji(akun.id); throw new Error("Sesi akun ini kedaluwarsa. Masuk ulang sekali."); }
      throw e;
    }
    // Isian yang belum terkirim milik akun sebelumnya dititipkan, bukan dihapus
    if (saya) await titipAntrean(`titipan/${alamat}/${saya.pengguna.id}`);
    await hapus("cache_hari_ini");
    aturKoneksi(akun.alamat, t);
    await pulihkanAntrean(`titipan/${akun.alamat}/${s.pengguna.id}`);
    await Promise.all([simpanJson(KUNCI_ALAMAT, akun.alamat), simpanRahasia(KUNCI_TOKEN, t), simpanJson(KUNCI_SAYA, s)]);
    setAlamat(akun.alamat);
    setToken(t);
    setSaya(s);
  }, [saya, alamat]);

  const gantiToken = useCallback(async (t: string) => {
    aturKoneksi(alamat, t);
    await simpanRahasia(KUNCI_TOKEN, t);
    setToken(t);
  }, [alamat]);

  const nilai = useMemo(() => ({ memuat, alamat, token, saya, pesanMasuk, masuk, keluar, perbaruiSaya, gantiToken, pakaiAkunUji }),
    [memuat, alamat, token, saya, pesanMasuk, masuk, keluar, perbaruiSaya, gantiToken, pakaiAkunUji]);
  return <KonteksSesi value={nilai}>{children}</KonteksSesi>;
}
