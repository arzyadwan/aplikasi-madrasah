import Constants from "expo-constants";
import { router } from "expo-router";
import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Hero } from "@/components/v2";
import { DaftarAkunUji } from "@/components/akun-uji";
import { Pressable, StyleSheet, View } from "react-native";
import { minta } from "@/lib/api";
import { useAntrean } from "@/lib/antrean";
import { konfirmasi } from "@/lib/konfirmasi";
import { useSaya, useSesi } from "@/lib/sesi";
import { LABEL_PERAN } from "@/lib/tipe";
import { inisialNama, singkatMapel } from "@/lib/nama";
import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";
import { Layar, Masukan, Pesan, T, Tombol, W, type JenisPesan } from "@/components/ui";

export default function Akun() {
  const { pengguna: u, profil } = useSaya();
  const { alamat, keluar, gantiToken } = useSesi();
  const antrean = useAntrean();
  const gagal = antrean.filter(x => x.galat).length;
  const [buka, setBuka] = useState(false);
  const [lihatAntrean, setLihatAntrean] = useState(false);
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: JenisPesan; teks: string } | null>(null);

  async function ganti() {
    setPesan(null);
    if (baru.length < 8) { setPesan({ jenis: "galat", teks: "Kata sandi baru minimal 8 karakter." }); return; }
    if (baru !== ulang) { setPesan({ jenis: "galat", teks: "Ulangi kata sandi baru dengan benar." }); return; }
    setProses(true);
    try {
      const r = await minta<{ token: string }>("/api/m/sandi", { body: { lama, baru } });
      await gantiToken(r.token);
      setLama(""); setBaru(""); setUlang("");
      setPesan({ jenis: "ok", teks: "Kata sandi berhasil diganti. Perangkat lain otomatis keluar." });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal mengganti kata sandi." });
    } finally {
      setProses(false);
    }
  }

  async function prosesKeluar() {
    const pesanKeluar = antrean.length
      ? `Ada ${antrean.length} isian yang belum terkirim. Jika keluar sekarang, isian itu akan terhapus dari HP.`
      : "Anda akan keluar dari aplikasi di HP ini.";
    if (await konfirmasi("Keluar", pesanKeluar, "Keluar")) await keluar();
  }

  const ringkasan = [
    [LABEL_PERAN[u.peran], "Peran"],
    ...(u.kelasWali.length ? [[u.kelasWali.map(k => k.nama).join(", "), "Wali kelas"]] : []),
    profil?.mapel.length ? [profil.mapel.map(singkatMapel).join(", "), "Mapel"] : [NAMA_SEKOLAH, "Madrasah"],
  ];

  return (
    <Layar>
      <Hero style={a2.hero}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali ke Beranda" onPress={() => router.navigate("/")} hitSlop={4} style={a2.kembali}>
          <Ionicons name="chevron-back" color={W.putih} size={22} />
        </Pressable>
        <View importantForAccessibility="no-hide-descendants" style={a2.avatar}>
          <T berat={800} ukuran={28} style={{ color: "#3D2600" }}>{inisialNama(u.nama)}</T>
        </View>
        <View style={{ alignItems: "center" }}>
          <T berat={800} ukuran={18} style={{ color: W.putih, textAlign: "center" }}>{u.nama}</T>
          <T ukuran={13} style={{ color: "#BFE0D3" }}>{profil?.nip ? `NIP ${profil.nip}` : `@${u.username}`}</T>
        </View>
      </Hero>
      <View style={a2.ringkasan}>
        {ringkasan.map(([nilai, label], i) =>
          <View key={label} accessible accessibilityLabel={`${label}: ${nilai}`} style={[a2.kolom, i > 0 && { borderLeftWidth: 1, borderLeftColor: "#EDF2EF" }]}>
            <T berat={800} ukuran={15} numberOfLines={2} style={{ textAlign: "center" }}>{nilai}</T><T ringkas ukuran={13} style={{ color: "#586A63" }}>{label}</T>
          </View>)}
      </View>
      <View style={a2.kelompok}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ganti kata sandi" accessibilityState={{ expanded: buka }} onPress={() => setBuka(!buka)} style={[a2.baris, a2.garis]}>
          <View style={[a2.ikon, { backgroundColor: "#E1F2EA" }]}><Ionicons name="key-outline" size={18} color={W.utama} /></View>
          <T numberOfLines={1} berat={600} style={{ flex: 1 }}>Ganti kata sandi</T>
          <Ionicons name={buka ? "chevron-down" : "chevron-forward"} color={W.redup} size={18} />
        </Pressable>
        {buka && <View style={{ gap: 12, paddingVertical: 12 }}>
          <Masukan label="Kata sandi lama" value={lama} onChangeText={setLama} secureTextEntry />
          <Masukan label="Kata sandi baru (min. 8 karakter)" value={baru} onChangeText={setBaru} secureTextEntry />
          <Masukan label="Ulangi kata sandi baru" value={ulang} onChangeText={setUlang} secureTextEntry />
          {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
          <Tombol judul="Simpan" onPress={ganti} memuat={proses} />
        </View>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Antrean pengiriman, ${antrean.length ? antrean.length + " belum terkirim" : "semua terkirim"}`} accessibilityState={{ expanded: lihatAntrean }} onPress={() => setLihatAntrean(!lihatAntrean)} style={[a2.baris, a2.garis]}>
          <View style={[a2.ikon, { backgroundColor: "#FFF4D6" }]}><Ionicons name="cloud-upload-outline" size={18} color="#8A5300" /></View>
          <T numberOfLines={1} berat={600} style={{ flex: 1 }}>Antrean pengiriman</T>
          <T ringkas berat={700} ukuran={13} style={{ color: antrean.length ? (gagal ? W.merah : W.kuning) : W.hadir }}>{antrean.length ? `${antrean.length} belum terkirim` : "Semua terkirim"}</T>
        </Pressable>
        {lihatAntrean && <T redup style={{ paddingVertical: 10 }}>{antrean.length
          ? `${antrean.length - gagal} menunggu pengiriman, ${gagal} perlu diperbaiki. Ketuk ikon antrean di bagian atas untuk melihat isian.`
          : "Tidak ada isian dalam antrean."}</T>}
        <View accessible accessibilityLabel={`Server, ${alamat.replace(/^https?:\/\//, "")}`} style={a2.baris}>
          <View style={[a2.ikon, { backgroundColor: "#E5EDFF" }]}><Ionicons name="server-outline" color="#2F55C9" size={18} /></View>
          <View style={{ flex: 1 }}><T berat={600}>Server</T><T numberOfLines={1} ukuran={13} style={{ color: "#586A63" }}>{alamat.replace(/^https?:\/\//, "")}</T></View>
        </View>
      </View>
      <DaftarAkunUji judul="Ganti akun uji" />
      <Pressable accessibilityRole="button" accessibilityLabel="Keluar" onPress={() => void prosesKeluar()} style={({ pressed }) => [a2.kelompok, a2.baris, pressed && { opacity: 0.7 }]}>
        <View style={[a2.ikon, { backgroundColor: W.merahMuda }]}><Ionicons name="log-out-outline" size={18} color={W.merah} /></View>
        <T berat={700} style={{ flex: 1, color: W.merah }}>Keluar</T>
      </Pressable>
      <T ukuran={13} style={{ textAlign: "center", color: W.redup, marginTop: 8 }}>{NAMA_APLIKASI} versi {Constants.expoConfig?.version ?? "-"}</T>
    </Layar>
  );
}

const a2 = StyleSheet.create({
  hero: { marginHorizontal: -16, marginTop: -16, paddingTop: 22, paddingBottom: 70, alignItems: "center", gap: 10 },
  kembali: { alignSelf: "flex-start", width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#1B7258" },
  avatar: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, borderColor: W.putih, alignItems: "center", justifyContent: "center", backgroundColor: W.emas },
  ringkasan: { marginTop: -60, flexDirection: "row", backgroundColor: W.putih, borderRadius: 20, padding: 14, elevation: 5, shadowColor: "#0C3C2D", shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  kolom: { flex: 1, alignItems: "center", paddingHorizontal: 3 },
  kelompok: { backgroundColor: W.putih, borderRadius: 18, paddingVertical: 4, paddingHorizontal: 14 },
  baris: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12 },
  garis: { borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
  ikon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
