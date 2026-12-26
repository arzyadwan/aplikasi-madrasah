import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BarisIstirahat, Daftar, HeroTugas, JudulBagian, LayarBuku, Lis, Ruang, TANDA, Waktu, type IsiTanda } from "@/components/buku";
import { Pesan, T, TiraiStatus, Tombol, W } from "@/components/ui";
import { Kerangka } from "@/components/v2";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { istirahatPelajaran, istirahatSekarang, selipkanIstirahat, teksIstirahat, type Istirahat } from "@/lib/istirahat";
import { useMuat, useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { keadaanPelajaran, keadaanPengganti, tugasBerikut } from "@/lib/tugas";
import { tanpaGelar } from "@/lib/nama";
import { LABEL_STATUS_GURU, teksHadir, type ItemJadwal, type ResponsPengganti, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, jamBuka, jamDiZona, jamTitik, rentangWaktu, tanggalDiZona } from "@/lib/waktu";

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

export function DaftarPelajaran({ jadwal, istirahat, kini, libur }: { jadwal: PelajaranSaya[]; istirahat?: Istirahat[]; kini: string; libur: boolean }) {
  const sekarang = istirahatSekarang(istirahat, kini);
  return <Daftar>{selipkanIstirahat(jadwal, libur ? [] : istirahat).map((x) => {
    if ("istirahat" in x) return <BarisIstirahat key={x.istirahat.mulai} r={x.istirahat} kini={x.istirahat === sekarang} />;
    const j = x.pelajaran;
    const keadaan = keadaanPelajaran(j, kini, libur);
    const [mulai, selesai] = rentangWaktu(j.waktu).map(jamTitik);
    const absensi = j.antre ? (j.antre.body.absensi as { status: StatusSiswa }[]) : Object.values(j.pertemuan?.absensi ?? {});
    const tanda: IsiTanda[] = keadaan === "isi"
      ? [{ teks: teksHadir(absensi.map((x) => x.status)) }, j.antre ? (j.antre.galat ? TANDA.tolak : TANDA.tunggu) : j.pertemuan?.diperiksa ? TANDA.periksa : TANDA.kirim]
      : [{ kini: { teks: "Belum diabsen", nada: "penting" as const }, lewat: { teks: "Terlewat, belum diabsen", nada: "perhatian" as const }, nanti: { teks: `Bisa diisi mulai ${jamTitik(jamBuka(j.waktu))}` }, libur: { teks: "Libur" } }[keadaan]];
    if (j.pertemuan?.pengganti && !j.antre) tanda.push({ teks: `Digantikan ${tanpaGelar(j.pertemuan.namaGuru)}` });
    if (keadaan === "kini" || keadaan === "nanti") tanda.push(...istirahatPelajaran(j.waktu, istirahat).map((r) => ({ teks: teksIstirahat(r) })));
    const pudar = keadaan === "nanti" || keadaan === "libur";
    return <Lis key={j.id} kini={keadaan === "kini"} pudar={pudar} kiri={<Waktu mulai={mulai} selesai={selesai} pudar={pudar} />} judul={j.kelas.nama} tambahan={mapelDiajar(j)} tanda={tanda}
      label={`${j.kelas.nama}, ${mapelDiajar(j)}, pukul ${mulai}, ${tanda.map((x) => x.teks).join(", ")}`} onPress={pudar ? undefined : () => bukaPelajaran(j)} />;
  })}</Daftar>;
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

export function BerandaGuru() {
  const { pengguna } = useSaya();
  const { data, memuat, offline, galat, antrean, hari, kini, segar, libur, jadwal, istirahat, pagi, pengganti, segarkan, absen, status, datang, keAbsen, jamDatang } = useBeranda();
  const tugas = tugasBerikut({ jadwal, kini, libur: !!libur, datang });
  const gagal = antrean.filter((x) => x.galat).length;
  const kosong = pengganti.data?.jadwal.filter((j) => keadaanPengganti(j, kini) === "kini").length ?? 0;
  const pertama = jadwal[0];

  const hero = (() => {
    if (!data) return { kecil: "Hari ini", besar: memuat ? "Memuat jadwal" : "Jadwal belum ada", kata: true, ket: memuat ? undefined : offline ? "Belum ada jadwal tersimpan di HP ini. Sambungkan internet dulu." : undefined };
    if (!segar) return { kecil: "Belum diperbarui", besar: "Jadwal hari ini belum ada", kata: true, ket: `Yang tampil adalah jadwal ${data.data.tanggalTeks}. Sambungkan internet untuk memperbaruinya.` };
    if (tugas.jenis === "kini" || tugas.jenis === "lewat" || tugas.jenis === "nanti") {
      const j = tugas.pelajaran;
      const [mulai, selesai] = rentangWaktu(j.waktu);
      const jeda = istirahatSekarang(istirahatPelajaran(j.waktu, istirahat), kini);
      const isi = { judul: "Absen siswa", ikon: "list" as const, onPress: () => bukaPelajaran(j) };
      if (tugas.jenis === "kini") return { kecil: mulai && kini < mulai ? `Sebentar lagi, pukul ${jamTitik(mulai)}` : jeda ? `Istirahat, lanjut ${jamTitik(jeda.selesai)}` : `Sekarang, sampai ${jamTitik(selesai)}`, besar: j.kelas.nama, ket: `${j.mapel.nama}, ${j.siswa.length} siswa`, tombol: isi };
      if (tugas.jenis === "lewat") return { kecil: `Terlewat, pukul ${jamTitik(mulai)} tadi`, besar: j.kelas.nama, ket: "Belum diabsen. Masih bisa diisi sampai hari ini berakhir.", tombol: isi, telat: true };
      return { kecil: `Berikutnya, pukul ${jamTitik(mulai)}`, besar: j.kelas.nama, ket: `${j.mapel.nama}. Absennya bisa diisi mulai ${jamTitik(jamBuka(j.waktu))}.` };
    }
    switch (tugas.jenis) {
      case "perbaiki": return { kecil: "Perlu Anda perbaiki", besar: "Absen datang belum masuk", kata: true, ket: pagi?.galat, tombol: { judul: "Perbaiki absen", ikon: "camera" as const, onPress: keAbsen }, telat: true };
      case "datang": return { kecil: "Mulai dari sini", besar: "Absen datang", kata: true, ket: pertama ? `Kelas pertama Anda ${pertama.kelas.nama}, pukul ${jamTitik(rentangWaktu(pertama.waktu)[0])}.` : "Tidak ada jadwal mengajar hari ini.", tombol: { judul: "Ambil foto", ikon: "camera" as const, onPress: keAbsen } };
      case "halangan": return { kecil: "Hari ini", besar: LABEL_STATUS_GURU[status!], kata: true, ket: jadwal.length ? "Sudah dilaporkan. Kelas Anda masuk daftar yang perlu digantikan." : "Sudah dilaporkan." };
      case "libur": return { kecil: "Hari ini", besar: "Libur", kata: true, ket: `${libur}. Tidak perlu absen, kecuali Anda datang.`, tombol: datang === "belum" ? { judul: "Absen datang", ikon: "camera" as const, onPress: keAbsen } : undefined };
      case "selesai": return { kecil: "Hari ini", besar: "Selesai", kata: true, ket: `${jadwal.length} kelas sudah diabsen.` };
      default: return { kecil: "Hari ini", besar: "Tidak ada jadwal mengajar", kata: true };
    }
  })();

  return <View style={{ flex: 1 }}>
    <LayarBuku segarkan={segarkan} memuat={memuat}>
      <HeroTugas tanggal={formatTanggal(hari).replace(/ \d{4}$/, "")} nama={pengguna.nama} {...hero} />
      {datang === "hadir" && <Pressable accessibilityRole="button" accessibilityLabel="Lihat absen datang" onPress={keAbsen} style={s.datang}>
        <Ionicons name={pagi ? "time" : "checkmark-circle"} size={20} color={pagi ? W.kuning : W.utamaTua} />
        <T berat={600} ukuran={15} style={{ color: pagi ? W.kuning : W.utamaTua }}>
          {pagi ? "Absen datang menunggu sinyal" : `Anda sudah absen datang${jamDatang ? `, pukul ${jamTitik(jamDatang)}` : ""}${absen?.dalamRadius === false ? ", di luar madrasah" : ""}`}
        </T>
      </Pressable>}
      {antrean.length > 0 && <Pressable accessibilityRole="button" onPress={() => router.navigate("/antrean")} style={s.tunda}>
        <Ionicons name={gagal ? "alert-circle" : "time"} size={20} color={W.kuning} />
        <T berat={700} ukuran={15} style={{ flex: 1, color: W.kuning }}>{gagal ? `${gagal} isian perlu Anda perbaiki` : `${antrean.length} isian menunggu sinyal, terkirim sendiri nanti`}</T>
        <Ionicons name="chevron-forward" size={18} color={W.kuning} />
      </Pressable>}
      {galat && <Ruang><Pesan jenis="galat" teks={galat} /></Ruang>}
      {!data && <Ruang>{memuat ? <Kerangka baris={4} /> : <Tombol jenis="garis" judul="Muat ulang jadwal" onPress={segarkan} />}</Ruang>}

      {jadwal.length > 0 && <>
        <JudulBagian kanan={libur || !segar ? undefined : `${jadwal.filter((j) => j.terisi).length} dari ${jadwal.length} selesai`}>{segar ? "Jadwal mengajar hari ini" : "Jadwal tersimpan"}</JudulBagian>
        <DaftarPelajaran jadwal={jadwal} istirahat={istirahat} kini={kini} libur={!!libur} />
      </>}

      {data && <>
        <JudulBagian>Lainnya</JudulBagian>
        <Daftar>
          {pengguna.kelasWali.length > 0 && <Lis ikon="people" judul={`Kelas binaan ${pengguna.kelasWali.map((k) => k.nama).join(", ")}`} tanda={[{ teks: "Anda wali kelasnya" }]} onPress={() => router.navigate("/kelas")} />}
          {!libur && <Lis ikon="swap-horizontal" judul="Gantikan guru lain" tanda={[kosong ? { teks: `${kosong} kelas belum ada gurunya`, nada: "perhatian" } : { teks: "Kelas yang gurunya berhalangan" }]} onPress={() => router.navigate("/pengganti")} />}
          {pengguna.peran !== "GURU" && <>
            <Lis ikon="calendar" judul="Jadwal mengajar sepekan" onPress={() => router.navigate("/jadwal")} />
            <Lis ikon="book" judul="Nilai siswa" onPress={() => router.navigate("/nilai")} />
          </>}
        </Daftar>
      </>}
    </LayarBuku>
    <TiraiStatus warna={"telat" in hero && hero.telat ? W.coklat : W.utamaTua} />
  </View>;
}

const s = StyleSheet.create({
  datang: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingTop: 10, paddingHorizontal: 18 },
  tunda: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 48, marginTop: 12, marginHorizontal: 16, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 13, backgroundColor: W.kuningMuda },
});
