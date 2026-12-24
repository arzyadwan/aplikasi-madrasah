import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AKUN_UJI_AKTIF, daftarAkunUji, hapusAkunUji, type AkunUji } from "@/lib/akun-uji";
import { useSesi } from "@/lib/sesi";
import { LABEL_PERAN } from "@/lib/tipe";
import { inisialNama } from "@/lib/nama";
import { Pesan, T, W } from "./ui";

/** Daftar akun uji tersimpan (mode uji saja): ketuk untuk berpindah akun tanpa mengetik sandi. */
export function DaftarAkunUji({ judul = "Akun uji tersimpan" }: { judul?: string }) {
  const { saya, pakaiAkunUji } = useSesi();
  const [daftar, setDaftar] = useState<AkunUji[]>([]);
  const [proses, setProses] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => { void daftarAkunUji().then(setDaftar); }, [saya?.pengguna.id]);

  if (!AKUN_UJI_AKTIF) return null;
  const lain = daftar.filter((a) => a.id !== saya?.pengguna.id);
  if (lain.length === 0) return null;

  async function pilih(a: AkunUji) {
    setGalat(null);
    setProses(a.id);
    try {
      await pakaiAkunUji(a);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal berpindah akun.");
      setDaftar(await daftarAkunUji());
    } finally {
      setProses(null);
    }
  }

  async function lupakan(a: AkunUji) {
    await hapusAkunUji(a.id);
    setDaftar(await daftarAkunUji());
  }

  return (
    <View style={g.kartu}>
      <View style={g.kepala}>
        <T berat={700} ukuran={13}>{judul}</T>
        <T ukuran={13} style={{ color: W.redup }}>Mode uji</T>
      </View>
      {lain.map((a, i) => (
        <View key={a.id} style={[g.baris, i > 0 && g.garis]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Masuk sebagai ${a.nama}, ${LABEL_PERAN[a.peran]}`} disabled={!!proses}
            onPress={() => void pilih(a)} style={({ pressed }) => [g.isi, pressed && { opacity: 0.6 }]}>
            <View style={g.avatar}><T berat={800} ukuran={13} style={{ color: W.putih }}>{inisialNama(a.nama)}</T></View>
            <View style={{ flex: 1 }}>
              <T numberOfLines={1} berat={600} ukuran={14}>{a.nama}</T>
              <T numberOfLines={1} ukuran={13} style={{ color: W.redup }}>{a.ket ?? LABEL_PERAN[a.peran]}, @{a.username}</T>
            </View>
            {proses === a.id ? <ActivityIndicator color={W.utama} /> : <Ionicons name="chevron-forward" size={18} color={W.redup} />}
          </Pressable>
          {!a.bawaan && <Pressable accessibilityRole="button" accessibilityLabel={`Lupakan akun ${a.nama}`} hitSlop={6} onPress={() => void lupakan(a)} style={g.hapus}>
            <Ionicons name="close" size={16} color={W.redup} />
          </Pressable>}
        </View>
      ))}
      {galat && <Pesan jenis="galat" teks={galat} />}
    </View>
  );
}

const g = StyleSheet.create({
  kartu: { gap: 4, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: W.garis },
  kepala: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 },
  baris: { flexDirection: "row", alignItems: "center", gap: 8 },
  garis: { borderTopWidth: 1, borderTopColor: "#EDF2EF" },
  isi: { flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: W.utama, alignItems: "center", justifyContent: "center" },
  hapus: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
