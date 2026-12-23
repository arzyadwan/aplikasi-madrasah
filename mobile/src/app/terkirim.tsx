import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PitaJam, type KeadaanBlok } from "@/components/jam";
import { Judul, Layar, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, KartuDaftar } from "@/components/v2";
import { useAntrean, useTerkirim } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { jamDiZona, jamTitik, keadaanJadwal, rentangWaktu, tanggalDiZona, teksJam } from "@/lib/waktu";

export default function Terkirim() {
  const { jadwalId, kelas, hadir, ringkas, antreanId } = useLocalSearchParams<{ jadwalId: string; kelas: string; hadir: string; ringkas: string; antreanId?: string }>();
  const { zona } = useSaya();
  const { data } = useHariIni();
  const antrean = useAntrean();
  const konfirmasi = useTerkirim(antreanId);
  const { top } = useSafeAreaInsets();
  const isian = antrean.find(x => x.id === antreanId);
  const diantre = !!isian && !isian.galat;
  const ditolak = !!isian?.galat;
  const terkonfirmasi = !antreanId || !!konfirmasi;
  const hari = tanggalDiZona(zona);
  const kini = jamDiZona(zona, new Date());
  const antreJadwal = new Map(antrean.filter(x => x.path === "/api/pertemuan" && x.body.tanggal === hari).map(x => [x.body.jadwalId, x]));
  const jadwal = (data?.data.tanggal === hari ? data.data.jadwal : []).filter(j => j.milikSaya).sort((a, b) => a.jamMulai - b.jamMulai)
    .map(j => {
      const lokal = antreJadwal.get(j.id);
      const keadaan: KeadaanBlok = lokal ? (lokal.galat ? "DITOLAK" : "MENUNGGU")
        : keadaanJadwal((j.id === jadwalId && terkonfirmasi) || !!j.pertemuan, j.waktu, kini);
      return { ...j, keadaan };
    });
  const belum = jadwal.filter(j => j.keadaan !== "TERISI" && j.keadaan !== "MENUNGGU" && j.keadaan !== "DITOLAK");
  const berikut = belum.find(j => j.keadaan !== "LEWAT") ?? belum[0];
  const mulai = berikut && jamTitik(rentangWaktu(berikut.waktu)[0]);
  const adaDitolak = ditolak || jadwal.some(j => j.keadaan === "DITOLAK");
  const adaMenunggu = diantre || jadwal.some(j => j.keadaan === "MENUNGGU");
  const judul = ditolak ? "Isian perlu diperbaiki" : diantre ? "Menunggu dikirim" : terkonfirmasi ? "Pertemuan tercatat" : "Status pengiriman belum diketahui";

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <Layar>
      <StatusBar style="dark" />
      <View style={{ paddingTop: top + 12, gap: 18 }}>
        <View style={[s.beres, { backgroundColor: ditolak ? W.merahMuda : terkonfirmasi ? W.utamaLatar : W.kuningMuda }]}><Ionicons name={ditolak ? "alert-circle-outline" : terkonfirmasi ? "checkmark" : "phone-portrait-outline"} size={38} color={ditolak ? W.merah : terkonfirmasi ? W.utamaTua : W.kuning} /></View>
        <View>
          <T accessibilityRole="header" berat={800} ukuran={24} style={[s.tengah, { lineHeight: 30 }]}>{judul}</T>
          <T ukuran={15} redup style={s.tengah}>Absen siswa dan jurnal · {kelas}</T>
          <T ukuran={15} redup style={s.tengah}>{ringkas ? `${hadir} hadir, ${ringkas}` : `Semua hadir, ${hadir} siswa`}</T>
          {diantre && <T ukuran={15} redup style={s.tengah}>Keduanya tersimpan sebagai satu isian di HP dan belum tercatat di server.</T>}
          {ditolak && <T ukuran={15} redup style={s.tengah}>{isian.galat}</T>}
        </View>
        {jadwal.length > 0 && <PitaJam jumlah={Math.max(9, ...jadwal.map(j => j.jamSelesai))}
          blok={jadwal.map(j => ({ id: j.id, mulai: j.jamMulai, selesai: j.jamSelesai, teks: j.kelas.nama, keadaan: j.keadaan }))} />}
      </View>
      {jadwal.length > 0 && <View style={{ gap: 8, marginTop: 8 }}>
        <Judul kecil>{berikut?.keadaan === "LEWAT" ? "Masih perlu diisi" : "Kelas berikutnya"}</Judul>
        <KartuDaftar>{berikut
          ? <BarisDaftar akhir judul={`${singkatMapel(berikut.mapel.nama)}, kelas ${berikut.kelas.nama}`} sub={`Jam ${teksJam(berikut.jamMulai, berikut.jamSelesai)}${mulai ? `, mulai ${mulai}` : ""}`} />
          : adaDitolak ? <BarisDaftar akhir judul="Ada isian yang perlu diperbaiki" />
          : adaMenunggu ? <BarisDaftar akhir judul="Masih ada isian yang menunggu dikirim" />
          : <BarisDaftar akhir judul="Semua absen kelas hari ini terkirim" />}</KartuDaftar>
      </View>}
      <View style={{ gap: 4, marginTop: 8 }}>
        <Tombol judul="Kembali ke Beranda" onPress={() => router.dismissTo("/")} />
        <View style={{ alignItems: "center" }}><Tombol jenis="teks" judul={`Ubah absen ${kelas}`} onPress={() => router.replace({ pathname: "/isi/[jadwalId]", params: { jadwalId, ...(isian ? { antreanId: isian.id } : {}) } })} /></View>
      </View>
    </Layar>
  </View>;
}

const s = StyleSheet.create({
  beres: { width: 72, height: 72, borderRadius: 36, alignSelf: "center", alignItems: "center", justifyContent: "center" },
  tengah: { textAlign: "center" },
});
