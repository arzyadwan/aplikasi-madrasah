import Ionicons from "@expo/vector-icons/Ionicons";
import NetInfo from "@react-native-community/netinfo";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, AppState, Pressable } from "react-native";
import { isiAntrean, sinkronkan, useAntrean } from "@/lib/antrean";
import { T, W } from "./ui";

function useStatusAntrean(otomatis: boolean) {
  const antrean = useAntrean();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const coba = () => { if (isiAntrean().some((x) => !x.galat)) void sinkronkan().catch(() => Alert.alert("Isian di HP tidak bisa dibaca atau disimpan.")); };
    const hentiNet = NetInfo.addEventListener((s) => {
      const ada = s.isConnected !== false && s.isInternetReachable !== false;
      setOnline(ada);
      if (ada && otomatis) coba();
    });
    if (!otomatis) return hentiNet;
    const hentiApp = AppState.addEventListener("change", (st) => { if (st === "active") coba(); });
    const t = setInterval(coba, 60000);
    return () => { hentiNet(); hentiApp.remove(); clearInterval(t); };
  }, [otomatis]);

  const gagal = antrean.filter(x => x.galat).length;
  const tunggu = antrean.length - gagal;
  const teks = [online ? "" : "Tidak ada sinyal", tunggu ? `${tunggu} menunggu` : "", gagal ? `${gagal} perlu diperbaiki` : ""].filter(Boolean).join(", ");
  return { antrean, online, gagal, teks };
}

/** Mengirim isian yang tertahan begitu ada sinyal. Dipasang sekali di akar aplikasi. */
export function PengirimOtomatis() {
  useStatusAntrean(true);
  return null;
}

/** Penanda di kepala layar; hanya tampil bila tidak ada sinyal atau ada isian yang belum terkirim. */
export function StatusSinkron({ warna = W.putih }: { warna?: string }) {
  const { antrean, online, gagal, teks } = useStatusAntrean(false);
  if (online && !antrean.length) return null;
  return <Pressable accessibilityRole="button" onPress={() => router.navigate("/antrean")} accessibilityLabel={`Isian belum terkirim. ${teks}`} style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 3 }}>
    <Ionicons name={gagal ? "alert-circle" : !online ? "cloud-offline-outline" : "time"} size={22} color={warna} />
    {antrean.length > 0 && <T berat={700} ukuran={14.5} style={{ color: warna }}>{antrean.length}</T>}
  </Pressable>;
}
