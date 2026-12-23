import Constants from "expo-constants";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BarisDaftar, HeroSub, KartuDaftar } from "@/components/v2";
import { DaftarAkunUji } from "@/components/akun-uji";
import { StyleSheet, View } from "react-native";
import { minta } from "@/lib/api";
import { useAntrean } from "@/lib/antrean";
import { konfirmasi } from "@/lib/konfirmasi";
import { useSaya, useSesi } from "@/lib/sesi";
import { LABEL_PERAN } from "@/lib/tipe";
import { inisialNama, singkatMapel } from "@/lib/nama";
import { NAMA_APLIKASI } from "@/lib/merek";
import { Judul, Kartu, Layar, Masukan, Pesan, T, Tombol, W, type JenisPesan } from "@/components/ui";

export default function Akun() {
  const { pengguna: u, profil } = useSaya();
  const { alamat, keluar, gantiToken } = useSesi();
  const antrean = useAntrean();
  const gagal = antrean.filter(x => x.galat).length;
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
      ? `Ada ${antrean.length} isian yang belum terkirim. Jika keluar sekarang, isian itu akan terhapus dari HP. Catatan yang sudah tersimpan di server tetap ada.`
      : "Anda akan keluar dari aplikasi di HP ini.";
    if (await konfirmasi("Keluar dari akun?", pesanKeluar, "Keluar")) await keluar();
  }

  const peran = [LABEL_PERAN[u.peran], ...(u.kelasWali.length ? [`Wali ${u.kelasWali.map(k => k.nama).join(", ")}`] : [])].join(" · ");

  return (
    <Layar penuh>
      <StatusBar style="dark" />
      <HeroSub terang judul="Profil & Akun" tanpaKembali={u.peran !== "GURU"} />
      <Kartu style={g.identitas}>
        <View importantForAccessibility="no-hide-descendants" style={g.avatar}><T berat={700} ukuran={18} style={{ color: W.utamaTua }}>{inisialNama(u.nama)}</T></View>
        <View style={{ flex: 1 }}>
          <T berat={700} ukuran={16}>{u.nama}</T>
          <T redup ukuran={13}>{profil?.nip ? `NIP ${profil.nip}` : `@${u.username}`}</T>
          <T redup ukuran={13}>{peran}</T>
          {!!profil?.mapel.length && <T redup ukuran={13}>{profil.mapel.map(singkatMapel).join(", ")}</T>}
        </View>
      </Kartu>
      <KartuDaftar>
        <BarisDaftar judul="Antrean pengiriman" onPress={() => router.navigate("/antrean")}
          status={antrean.length ? { teks: gagal ? `${antrean.length} belum terkirim, ${gagal} perlu diperbaiki` : `${antrean.length} menunggu dikirim`, warna: gagal ? W.merah : W.kuning } : { teks: "Semua terkirim", warna: W.utamaTua }}
          kanan={<Ionicons name="chevron-forward" size={18} color={W.redup} />} />
        <BarisDaftar akhir judul="Server" sub={alamat.replace(/^https?:\/\//, "")} />
      </KartuDaftar>
      <View style={g.sandi}>
        <Judul kecil>Ganti Kata Sandi</Judul>
        <Masukan label="Kata sandi lama" value={lama} onChangeText={setLama} secureTextEntry />
        <Masukan label="Kata sandi baru (min. 8 karakter)" value={baru} onChangeText={setBaru} secureTextEntry />
        <Masukan label="Ulangi kata sandi baru" value={ulang} onChangeText={setUlang} secureTextEntry />
        {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
        <Tombol judul="Simpan Kata Sandi" onPress={ganti} memuat={proses} nonaktif={!lama || !baru || !ulang} />
      </View>
      <DaftarAkunUji judul="Ganti akun uji" />
      <View style={g.keluar}><Tombol jenis="bahaya" judul="Keluar dari Akun" onPress={() => void prosesKeluar()} /></View>
      <T redup ukuran={13} style={{ textAlign: "center" }}>{NAMA_APLIKASI} versi {Constants.expoConfig?.version ?? "-"}</T>
    </Layar>
  );
}

const g = StyleSheet.create({
  identitas: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: W.utamaLatar },
  sandi: { gap: 12, marginTop: 8 },
  keluar: { marginTop: 12 },
});
