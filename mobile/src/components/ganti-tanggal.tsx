import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { W } from "./ui";
import { useSaya } from "@/lib/sesi";
import { formatTanggal, tanggalDiZona } from "@/lib/waktu";

/** Tanggal yang dilihat di tab Guru dan Periksa; mengikuti tanggal yang dibawa dari papan. */
export function useTanggalTab() {
  const { zona, pengguna } = useSaya();
  const param = useLocalSearchParams<{ tanggal?: string; catatan?: string; buka?: string; akun?: string }>();
  // Parameter tab bertahan saat berganti akun; jangan pakai bawaan akun lain
  const { tanggal: dibawa, catatan, buka } = param.akun === pengguna.id ? param : {} as Partial<typeof param>;
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(dibawa && dibawa <= hariIni ? dibawa : hariIni);
  const [terbuka, setTerbuka] = useState(false);
  useEffect(() => {
    if (dibawa && /^\d{4}-\d{2}-\d{2}$/.test(dibawa)) setTanggal(dibawa);
  }, [dibawa, buka]);
  return { tanggal, setTanggal, hariIni, terbuka, setTerbuka, dituju: catatan || null, buka };
}

export function TombolTanggal({ tanggal, terbuka, onPress }: { tanggal: string; terbuka: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ganti tanggal, ${formatTanggal(tanggal)}`} accessibilityState={{ expanded: terbuka }} hitSlop={2} onPress={onPress}
    style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: W.garis, backgroundColor: W.putih, alignItems: "center", justifyContent: "center" }}>
    <Ionicons name="calendar-outline" size={20} color={W.teks} />
  </Pressable>;
}
