import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { TANDA, type IsiTanda } from "@/components/buku";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { useMuat, useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { keadaanPelajaran } from "@/lib/tugas";
import { tanpaGelar } from "@/lib/nama";
import { LABEL_STATUS_GURU, teksHadir, type ItemJadwal, type ResponsPengganti, type StatusSiswa } from "@/lib/tipe";
import { jamBuka, jamDiZona, jamTitik, tanggalDiZona } from "@/lib/waktu";

/** Jam sekarang, diperbarui tiap setengah menit selama layar terbuka. */
export function useKini() {
  const [kini, setKini] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    setKini(new Date());
    const timer = setInterval(() => setKini(new Date()), 30000);
    return () => clearInterval(timer);
  }, []));
  return kini;
}

/** Jadwal mengajar hari ini berikut isian yang masih tertahan di HP. */
export function useJadwalSaya() {
  const { zona } = useSaya();
  const sumber = useHariIni();
  const antrean = useAntrean();
  const waktuKini = useKini();
  const { data } = sumber;
  const hari = tanggalDiZona(zona, waktuKini);
  const tanggal = data?.data.tanggal;
  const segar = tanggal === hari;
  const kini = segar ? jamDiZona(zona, waktuKini) : "00:00";
  const libur = segar ? data?.data.libur ?? null : null;
  const lokal = antrean.filter((x) => x.body.tanggal === tanggal);
  const jadwal = (data?.data.jadwal ?? []).filter((j) => j.milikSaya).sort((a, b) => a.jamMulai - b.jamMulai).map((j) => {
    const antre = lokal.find((x) => x.path === "/api/pertemuan" && x.body.jadwalId === j.id);
    return { ...j, antre, terisi: !!j.pertemuan || !!antre };
  });
  return { ...sumber, antrean, hari, kini, segar, libur, jadwal, istirahat: data?.istirahat, pagi: lokal.find((x) => x.path === "/api/absen-guru") };
}
export type PelajaranSaya = ReturnType<typeof useJadwalSaya>["jadwal"][number];

export function bukaPelajaran(j: PelajaranSaya) {
  router.push({ pathname: "/isi/[jadwalId]", params: j.antre?.galat ? { jadwalId: j.id, antreanId: j.antre.id } : { jadwalId: j.id } });
}

export const mapelDiajar = (j: ItemJadwal) => (j.pertemuan?.mapel ?? j.mapel).nama;

/** Keadaan pelajaran hari ini dalam kata-kata, untuk rincian di Jadwal. */
export function tandaPelajaran(j: PelajaranSaya, kini: string, libur: boolean): IsiTanda[] {
  const keadaan = keadaanPelajaran(j, kini, libur);
  const absensi = j.antre ? (j.antre.body.absensi as { status: StatusSiswa }[]) : Object.values(j.pertemuan?.absensi ?? {});
  const tanda: IsiTanda[] = keadaan === "isi"
    ? [{ teks: teksHadir(absensi.map((x) => x.status)) }, j.antre ? (j.antre.galat ? TANDA.tolak : TANDA.tunggu) : j.pertemuan?.diperiksa ? TANDA.periksa : TANDA.kirim]
    : [{ kini: { teks: "Belum diabsen", nada: "penting" as const }, lewat: { teks: "Terlewat, belum diabsen", nada: "perhatian" as const }, nanti: { teks: `Bisa diisi mulai ${jamTitik(jamBuka(j.waktu))}` }, libur: { teks: "Libur" } }[keadaan]];
  if (j.pertemuan?.pengganti && !j.antre) tanda.push({ teks: `Digantikan ${tanpaGelar(j.pertemuan.namaGuru)}` });
  return tanda;
}

/** Semua yang dibutuhkan Beranda guru, apa pun tampilannya. */
export function useBeranda() {
  const { zona } = useSaya();
  const saya = useJadwalSaya();
  const { data, muat, hari, segar, libur, pagi } = saya;
  const bukti = useBuktiAbsen();
  const pengganti = useMuat<ResponsPengganti>(segar && !libur ? "/api/m/pengganti" : null);
  const { muat: muatPengganti } = pengganti;
  const segarkan = useCallback(() => { muat(); muatPengganti(); }, [muat, muatPengganti]);
  useSegarkan(segarkan);

  const absen = segar ? data?.absenSaya : null;
  const status = absen?.status ?? (pagi && !pagi.galat ? pagi.body.status as keyof typeof LABEL_STATUS_GURU : bukti === hari ? "HADIR" : null);
  const datang: "belum" | "hadir" | "halangan" | "ditolak" = pagi?.galat ? "ditolak" : !status ? "belum" : status === "HADIR" ? "hadir" : "halangan";
  const keAbsen = () => router.push(pagi?.galat ? { pathname: "/absen", params: { antreanId: pagi.id } } : "/absen");
  return { ...saya, pengganti, segarkan, absen, status, datang, keAbsen, jamDatang: absen ? jamDiZona(zona, absen.waktuMasuk) : null };
}
