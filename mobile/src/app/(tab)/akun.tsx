import Ionicons from "@expo/vector-icons/Ionicons";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useState } from "react";
import { Daftar, Kepala, LayarBuku, Lingkar, Lis, Ruang } from "@/components/buku";
import { DaftarAkunUji } from "@/components/akun-uji";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { minta } from "@/lib/api";
import { useAntrean } from "@/lib/antrean";
import { konfirmasi } from "@/lib/konfirmasi";
import { kabarkan } from "@/lib/kabar";
import { useSaya, useSesi } from "@/lib/sesi";
import { aturTampilanKartu, useTampilanKartu } from "@/lib/tampilan";
import { LABEL_PERAN } from "@/lib/tipe";
import { NAMA_APLIKASI } from "@/lib/merek";
import { Masukan, Pesan, T, Tombol, W } from "@/components/ui";
import { getar } from "@/components/v2";

export default function Akun() {
  const { pengguna: u, profil } = useSaya();
  const { keluar, gantiToken } = useSesi();
  const antrean = useAntrean();
  const [bukaSandi, setBukaSandi] = useState(false);
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  async function ganti() {
    setPesan(null);
    if (baru.length < 8) { setPesan("Kata sandi baru minimal 8 huruf atau angka."); return; }
    if (baru !== ulang) { setPesan("Kedua kata sandi baru belum sama. Ketik ulang."); return; }
    setProses(true);
    try {
      const r = await minta<{ token: string }>("/api/m/sandi", { body: { lama, baru } });
      await gantiToken(r.token);
      setLama(""); setBaru(""); setUlang("");
      setBukaSandi(false);
      kabarkan("Kata sandi diganti. HP lain otomatis keluar.");
    } catch (e) {
      setPesan(e instanceof Error ? e.message : "Gagal mengganti kata sandi.");
    } finally {
      setProses(false);
    }
  }

  async function prosesKeluar() {
    const pesanKeluar = antrean.length
      ? `Ada ${antrean.length} isian yang belum terkirim. Jika keluar sekarang, isian itu akan terhapus dari HP. Catatan yang sudah tersimpan di server tetap ada.`
      : "Anda akan keluar dari aplikasi di HP ini.";
    if (await konfirmasi("Keluar dari akun?", pesanKeluar, "Keluar")) await keluar();
  }

  const guru = u.peran === "GURU";
  const mapel = profil?.mapel ?? [];
  const kelas = u.kelasWali ?? [];
  const peran = guru && mapel.length
    ? `Guru ${mapel.slice(0, 2).join(", ")}${mapel.length > 2 ? " dan lainnya" : ""}`
    : u.peran === "KEPALA" ? "Kepala madrasah" : LABEL_PERAN[u.peran];

  return (
    <LayarBuku kepala={<Kepala judul="Akun" akar={!guru} />}>
      <View style={g.identitas}>
        <Lingkar nama={u.nama} besar />
        <View style={{ flex: 1 }}>
          <T berat={700} ukuran={19}>{u.nama}</T>
          <T redup ukuran={15}>{peran}</T>
          {guru && kelas.length > 0 && <T redup ukuran={15}>Wali kelas {kelas.map(k => k.nama).join(", ")}</T>}
          {!guru && <T redup ukuran={15}>MTs Al-Ikhlas Lambuya</T>}
        </View>
      </View>
      <Daftar>
        {guru && <Lis ikon={antrean.length ? "time" : "checkmark-circle"}
          judul={antrean.length ? `${antrean.length} isian belum terkirim` : "Semua isian sudah terkirim"}
          onPress={() => router.navigate("/antrean")} />}
        {(guru || u.mengajar) && <PilihanTampilan />}
        <Lis ikon="key" judul="Ganti kata sandi" terbuka={bukaSandi} onPress={() => setBukaSandi(!bukaSandi)} />
        {bukaSandi && <View style={g.sandi}>
          <Masukan label="Kata sandi sekarang" value={lama} onChangeText={setLama} secureTextEntry />
          <Masukan label="Kata sandi baru, minimal 8 huruf atau angka" value={baru} onChangeText={setBaru} secureTextEntry />
          <Masukan label="Ulangi kata sandi baru" value={ulang} onChangeText={setUlang} secureTextEntry />
          {pesan && <Pesan jenis="galat" teks={pesan} />}
          <Tombol judul="Simpan kata sandi" onPress={ganti} memuat={proses} nonaktif={!lama || !baru || !ulang} />
        </View>}
        <Lis ikon="log-out" judul="Keluar" onPress={() => void prosesKeluar()} />
      </Daftar>
      <Ruang>
        <T redup ukuran={14}>{NAMA_APLIKASI} versi {Constants.expoConfig?.version ?? "-"}</T>
        <DaftarAkunUji judul="Ganti akun uji" />
      </Ruang>
    </LayarBuku>
  );
}

/** Tampilan coba: tiap guru menyalakannya sendiri dan bisa kembali kapan saja. */
function PilihanTampilan() {
  const nyala = useTampilanKartu();
  function ubah() {
    getar();
    void aturTampilanKartu(!nyala).catch(() => kabarkan("Pilihan tidak tersimpan di HP. Coba lagi."));
    if (!nyala) kabarkan("Tampilan kartu dinyalakan", { label: "Lihat", lakukan: () => router.navigate("/") });
  }
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked: nyala }} accessibilityLabel="Coba tampilan kartu. Untuk Beranda dan absen siswa. Bisa dimatikan kapan saja."
    onPress={ubah} style={({ pressed }) => [g.pilihan, pressed && { backgroundColor: "#EEF2F0" }]}>
    <View style={{ width: 34, alignItems: "center" }}><Ionicons name="albums" size={23} color={W.utamaTua} /></View>
    <View style={{ flex: 1 }}>
      <T berat={700} ukuran={17.5}>Coba tampilan kartu</T>
      <T redup ukuran={14.5}>Untuk Beranda dan absen siswa. Bisa dimatikan kapan saja.</T>
    </View>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Switch value={nyala} trackColor={{ true: W.utama, false: "#B7C4BE" }} thumbColor={W.putih} />
    </View>
  </Pressable>;
}

const g = StyleSheet.create({
  pilihan: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 70, paddingVertical: 10, paddingLeft: 18, paddingRight: 14, borderBottomWidth: 1, borderColor: W.garis },
  identitas: { flexDirection: "row", alignItems: "center", gap: 15, paddingVertical: 20, paddingHorizontal: 18 },
  sandi: { gap: 14, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 22 },
});
