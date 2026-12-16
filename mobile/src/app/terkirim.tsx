import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PitaJam } from "@/components/jam";
import { Judul, Layar, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, Hero, KartuDaftar, LatarStatus } from "@/components/v2";
import { useAntrean } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { jamDiZona, jamTitik, keadaanJadwal, rentangWaktu, tanggalDiZona, teksJam } from "@/lib/waktu";

export default function Terkirim() {
  const { jadwalId, kelas, hadir, ringkas, antre } = useLocalSearchParams<{ jadwalId: string; kelas: string; hadir: string; ringkas: string; antre: string }>();
  const { zona } = useSaya();
  const { data } = useHariIni();
  const antrean = useAntrean();
  const { top } = useSafeAreaInsets();
  const diantre = antre === "1";
  const hari = tanggalDiZona(zona);
  const kini = jamDiZona(zona, new Date());
  const jadwal = (data?.data.tanggal === hari ? data.data.jadwal : []).filter(j => j.milikSaya).sort((a, b) => a.jamMulai - b.jamMulai)
    .map(j => ({ ...j, keadaan: keadaanJadwal(j.id === jadwalId || !!j.pertemuan
      || antrean.some(x => x.path === "/api/pertemuan" && x.body.jadwalId === j.id && x.body.tanggal === hari && !x.galat), j.waktu, kini) }));
  const belum = jadwal.filter(j => j.keadaan !== "TERISI");
  const berikut = belum.find(j => j.keadaan !== "LEWAT") ?? belum[0];
  const mulai = berikut && jamTitik(rentangWaktu(berikut.waktu)[0]);

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <Layar>
      <Hero style={[s.hero, { paddingTop: top + 28 }]}>
        <View style={s.beres}><Ionicons name={diantre ? "phone-portrait-outline" : "checkmark"} size={40} color="#3D2600" /></View>
        <View>
          <T accessibilityRole="header" berat={800} ukuran={24} style={[s.tengah, { lineHeight: 30 }]}>{diantre ? "Tersimpan di HP" : `Absen ${kelas} terkirim`}</T>
          <T ukuran={15} style={[s.tengah, { color: "#D3EBE0" }]}>{ringkas ? `${hadir} hadir, ${ringkas}` : `Semua hadir, ${hadir} siswa`}</T>
          {diantre && <T ukuran={15} style={[s.tengah, { color: "#D3EBE0" }]}>Absen {kelas} dikirim otomatis saat ada internet.</T>}
        </View>
        {jadwal.length > 0 && <PitaJam jumlah={Math.max(9, ...jadwal.map(j => j.jamSelesai))}
          blok={jadwal.map(j => ({ id: j.id, mulai: j.jamMulai, selesai: j.jamSelesai, teks: j.kelas.nama, keadaan: j.keadaan }))} />}
      </Hero>
      {jadwal.length > 0 && <View style={{ gap: 8, marginTop: 8 }}>
        <Judul kecil>{berikut?.keadaan === "LEWAT" ? "Masih perlu diisi" : "Kelas berikutnya"}</Judul>
        <KartuDaftar>{berikut
          ? <BarisDaftar akhir judul={`${singkatMapel(berikut.mapel.nama)}, kelas ${berikut.kelas.nama}`} sub={`Jam ${teksJam(berikut.jamMulai, berikut.jamSelesai)}${mulai ? `, mulai ${mulai}` : ""}`} />
          : <BarisDaftar akhir judul="Semua kelas hari ini sudah diisi" sub="Terima kasih." />}</KartuDaftar>
      </View>}
      <View style={{ gap: 4, marginTop: 8 }}>
        <Tombol judul="Kembali ke Hari ini" onPress={() => router.dismissTo("/")} />
        <View style={{ alignItems: "center" }}><Tombol jenis="teks" judul={`Ubah absen ${kelas}`} onPress={() => router.replace({ pathname: "/isi/[jadwalId]", params: { jadwalId } })} /></View>
      </View>
    </Layar>
    <LatarStatus />
  </View>;
}

const s = StyleSheet.create({
  hero: { marginHorizontal: -16, marginTop: -16, paddingHorizontal: 18, paddingBottom: 24, gap: 18 },
  beres: { width: 76, height: 76, borderRadius: 24, alignSelf: "center", alignItems: "center", justifyContent: "center", backgroundColor: W.emas },
  tengah: { textAlign: "center", color: W.putih },
});
