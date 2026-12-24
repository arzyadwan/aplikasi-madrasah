import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { DaftarAkunUji } from "@/components/akun-uji";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { rapikanAlamat } from "@/lib/api";
import { ALAMAT_BAWAAN, useSesi } from "@/lib/sesi";
import { NAMA_APLIKASI } from "@/lib/merek";
import { Masukan, Pesan, T, Tombol, W } from "@/components/ui";

export default function Login() {
  const { masuk, pesanMasuk, alamat: alamatTersimpan } = useSesi();
  const { top } = useSafeAreaInsets();
  const [alamat, setAlamat] = useState(alamatTersimpan);
  const [username, setUsername] = useState("");
  const [sandi, setSandi] = useState("");
  const [lihat, setLihat] = useState(false);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [aturServer, setAturServer] = useState(!ALAMAT_BAWAAN || !alamatTersimpan);

  async function kirim() {
    setGalat(null);
    if (!alamat.trim()) { setGalat("Isi alamat server madrasah."); setAturServer(true); return; }
    if (!username.trim() || !sandi) { setGalat("Isi nama pengguna dan kata sandi."); return; }
    setProses(true);
    try {
      await masuk(alamat, username.trim().toLowerCase(), sandi);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal masuk.");
    } finally {
      setProses(false);
    }
  }

  const tidakAman = rapikanAlamat(alamat).startsWith("http://");

  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={{ flex: 1, backgroundColor: W.putih }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView style={{ backgroundColor: W.latar }} contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
          <View style={[g.kepala, { paddingTop: top + 44 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Logo madrasah, tekan lama untuk mengatur alamat server"
              onLongPress={() => setAturServer(true)}
              accessibilityActions={[{ name: "activate", label: "Atur alamat server" }]}
              onAccessibilityAction={() => setAturServer(true)} style={g.logo}>
              <Image source={require("../../assets/logo-madrasah.png")} style={{ width: 58, height: 58 }} resizeMode="contain" />
            </Pressable>
            <T accessibilityRole="header" berat={800} ukuran={35} style={g.judul}>{NAMA_APLIKASI}</T>
            <T ukuran={16} style={g.madrasah}>MTs Al-Ikhlas Lambuya</T>
          </View>
          <View style={g.form}>
            {pesanMasuk && <Pesan jenis="antre" teks={pesanMasuk} />}
            {aturServer && <Masukan label="Alamat server madrasah" value={alamat} onChangeText={setAlamat} placeholder="contoh: absen.madrasah.sch.id"
              autoCapitalize="none" autoCorrect={false} keyboardType="url" testID="alamat" />}
            {aturServer && tidakAman && <Pesan jenis="info" teks="Alamat memakai http (tidak terenkripsi). Gunakan https untuk pemakaian sehari-hari." />}
            <Masukan label="Nama pengguna" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" placeholder="Dari operator madrasah" testID="username" />
            <View>
              <Masukan label="Kata sandi" value={sandi} onChangeText={setSandi} secureTextEntry={!lihat} autoComplete="current-password" testID="sandi" onSubmitEditing={kirim}
                style={{ paddingRight: 50 }} />
              <Pressable accessibilityRole="button" accessibilityLabel={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onPress={() => setLihat(!lihat)}
                style={{ position: "absolute", bottom: 0, right: 0, width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={lihat ? "eye-off-outline" : "eye-outline"} size={20} color={W.redup} />
              </Pressable>
            </View>
            {galat && <Pesan jenis="galat" teks={galat} />}
            <Tombol judul={proses ? "Memeriksa…" : "Masuk"} onPress={kirim} memuat={proses} testID="tombol-masuk" />
            <T redup ukuran={14.5} style={{ textAlign: "center" }}>Lupa kata sandi? Hubungi operator atau TU madrasah.</T>
          </View>
          <View style={{ marginHorizontal: 16, marginTop: 14 }}><DaftarAkunUji judul="Masuk cepat (akun uji)" /></View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const g = StyleSheet.create({
  kepala: { alignItems: "center", paddingHorizontal: 20, paddingBottom: 34, backgroundColor: W.utamaTua, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  logo: { width: 76, height: 76, borderRadius: 22, backgroundColor: W.putih, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  judul: { color: W.putih, textAlign: "center", letterSpacing: -0.875, paddingTop: 3 },
  madrasah: { color: "#E6F3ED", textAlign: "center", paddingTop: 5 },
  form: { paddingHorizontal: 16, paddingTop: 26, gap: 14 },
});
