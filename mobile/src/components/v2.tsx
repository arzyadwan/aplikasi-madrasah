import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useRef, type PropsWithChildren, type ReactNode } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusSinkron } from "./status-sinkron";
import { T, W } from "./ui";

export function Hero({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.hero, style]}>
    <View pointerEvents="none" style={styles.simpul} importantForAccessibility="no-hide-descendants">
      <Image accessible={false} source={require("../../assets/logo-madrasah.png")} style={{ width: 190, height: 190, opacity: 0.08, tintColor: W.putih }} />
    </View>
    {children}
  </View>;
}

const styles = StyleSheet.create({
  hero: { backgroundColor: W.utama, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, padding: 16, gap: 8, overflow: "hidden" },
  simpul: { position: "absolute", right: -46, top: -50 },
  segmen: { flexDirection: "row", backgroundColor: "#E3EBE7", borderRadius: 14, padding: 3 },
  segmenItem: { flex: 1, minHeight: 42, borderRadius: 11, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  segmenAktif: { backgroundColor: W.putih, elevation: 2, shadowColor: "#0C3C2D", shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  kartuDaftar: { backgroundColor: W.putih, borderRadius: 18, paddingHorizontal: 14 },
  baris: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  barisGaris: { borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
  chip: { height: 40, minWidth: 48, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: "#D5E1DC", backgroundColor: W.putih, alignItems: "center", justifyContent: "center" },
  chipAktif: { backgroundColor: W.utama, borderColor: W.utama },
  kerangka: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: W.putih, borderRadius: 18, padding: 14 },
  kerangkaBulat: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#E3EBE7" },
  kerangkaGaris: { height: 10, borderRadius: 5, backgroundColor: "#E3EBE7" },
});

/** Getaran halus untuk umpan balik ketukan (diam bila perangkat tidak mendukung). */
export function getar(jenis: "pilih" | "sukses" = "pilih") {
  const p = jenis === "sukses" ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.selectionAsync();
  p.catch(() => {});
}

/** Hero untuk layar turunan: tombol kembali, judul, dan penanda antrean di dalam satu blok hijau. */
export function HeroSub({ judul, sub, kanan, tanpaKembali, onKembali, children }: PropsWithChildren<{ onKembali?: () => void; judul: string; sub?: string; kanan?: ReactNode; tanpaKembali?: boolean }>) {
  const { top } = useSafeAreaInsets();
  return <Hero style={{ marginHorizontal: -16, marginTop: -16, paddingTop: top + 14, paddingBottom: 18, gap: 14, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {!tanpaKembali && <Pressable accessibilityRole="button" accessibilityLabel="Kembali" hitSlop={4}
        onPress={onKembali ?? (() => router.canGoBack() ? router.back() : router.navigate("/"))}
        style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#1B7258", alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="chevron-back" size={22} color={W.putih} />
      </Pressable>}
      <View style={{ flex: 1 }}>
        <T ringkas berat={800} ukuran={tanpaKembali ? 24 : 18} style={{ color: W.putih, letterSpacing: -0.3 }}>{judul}</T>
        {!!sub && <T ringkas ukuran={14} style={{ color: "#D3EBE0" }}>{sub}</T>}
      </View>
      {kanan}
      <StatusSinkron />
    </View>
    {children}
  </Hero>;
}

/** Kontrol segmen: pilihan tunggal dalam satu jalur abu. */
export function Segmen<K extends string>({ pilihan, nilai, onUbah }: { pilihan: { kunci: K; label: string }[]; nilai: K; onUbah: (k: K) => void }) {
  return <View accessibilityRole="tablist" style={styles.segmen}>
    {pilihan.map(p => {
      const aktif = p.kunci === nilai;
      return <Pressable key={p.kunci} accessibilityRole="tab" accessibilityState={{ selected: aktif }}
        onPress={() => { if (!aktif) { getar(); onUbah(p.kunci); } }}
        style={[styles.segmenItem, aktif && styles.segmenAktif]}>
        <T ringkas tebal={aktif} ukuran={13} style={{ color: aktif ? W.teks : W.redup }}>{p.label}</T>
      </Pressable>;
    })}
  </View>;
}

/** Kartu putih berisi baris-baris padat dengan garis pemisah. */
export function KartuDaftar({ children }: PropsWithChildren) {
  return <View style={styles.kartuDaftar}>{children}</View>;
}

export function BarisDaftar({ kiri, judul, sub, subWarna, kanan, akhir, onPress, label }: {
  kiri?: ReactNode; judul: string; sub?: string; subWarna?: string; kanan?: ReactNode; akhir?: boolean; onPress?: () => void; label?: string;
}) {
  const isi = <>
    {kiri}
    <View style={{ flex: 1, minWidth: 0 }}>
      <T numberOfLines={2} berat={700} ukuran={15}>{judul}</T>
      {!!sub && <T numberOfLines={2} ukuran={13} style={{ color: subWarna ?? W.redup }}>{sub}</T>}
    </View>
    {kanan}
  </>;
  const gaya = [styles.baris, !akhir && styles.barisGaris];
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [...gaya, pressed && { opacity: 0.7 }]}>{isi}</Pressable>
    : <View accessible accessibilityLabel={label} style={gaya}>{isi}</View>;
}

/** Kerangka abu-abu berdenyut selama data dimuat. */
export function Kerangka({ baris = 3 }: { baris?: number }) {
  const nilai = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(nilai, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(nilai, { toValue: 0.55, duration: 650, useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [nilai]);
  return <View accessibilityRole="progressbar" accessibilityLabel="Memuat data" style={{ gap: 10 }}>
    {Array.from({ length: baris }, (_, i) => <Animated.View key={i} style={[styles.kerangka, { opacity: nilai }]}>
      <View style={styles.kerangkaBulat} />
      <View style={{ flex: 1, gap: 8 }}>
        <View style={[styles.kerangkaGaris, { width: "70%" }]} />
        <View style={[styles.kerangkaGaris, { width: "45%" }]} />
      </View>
    </Animated.View>)}
  </View>;
}

/** Penutup area status bar berwarna hijau, untuk layar tanpa header bawaan yang isinya digulir. */
export function LatarStatus() {
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: top, backgroundColor: W.utama, zIndex: 10 }} />;
}

/** Deretan chip pilihan (aktif gelap, lainnya bergaris), dapat digeser ke samping. */
export function Chip<K extends string>({ pilihan, nilai, onUbah }: { pilihan: { kunci: K; label: string; labelAkses?: string }[]; nilai: K; onUbah: (k: K) => void }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }}
    contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
    {pilihan.map(p => {
      const aktif = p.kunci === nilai;
      return <Pressable key={p.kunci} accessibilityRole="button" accessibilityState={{ selected: aktif }} accessibilityLabel={p.labelAkses ?? p.label}
        hitSlop={{ top: 4, bottom: 4 }} onPress={() => { if (!aktif) { getar(); onUbah(p.kunci); } }}
        style={[styles.chip, aktif ? styles.chipAktif : null]}>
        <T ringkas tebal={aktif} berat={aktif ? 700 : 600} ukuran={13} style={{ color: aktif ? W.putih : W.teks }}>{p.label}</T>
      </Pressable>;
    })}
  </ScrollView>;
}
