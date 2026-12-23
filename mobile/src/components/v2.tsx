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
  hero: { backgroundColor: W.utamaTua, padding: 16, gap: 8, overflow: "hidden" },
  simpul: { position: "absolute", right: -46, top: -50 },
  kartuDaftar: { backgroundColor: W.putih, borderRadius: 12, borderWidth: 1, borderColor: W.garis, paddingHorizontal: 14 },
  baris: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  barisGaris: { borderBottomWidth: 1, borderBottomColor: W.garis },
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
export function HeroSub({ judul, sub, kanan, tanpaKembali, onKembali, children, terang = false }: PropsWithChildren<{ onKembali?: () => void; judul: string; sub?: string; kanan?: ReactNode; tanpaKembali?: boolean; terang?: boolean }>) {
  const { top } = useSafeAreaInsets();
  const Permukaan = terang ? View : Hero;
  return <Permukaan style={{ marginHorizontal: -16, marginTop: -16, paddingHorizontal: 16, paddingTop: top + 14, paddingBottom: 16, gap: 12,
    ...(terang ? { backgroundColor: W.putih, borderBottomWidth: 1, borderColor: W.garis } : { borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }) }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {!tanpaKembali && <Pressable accessibilityRole="button" accessibilityLabel="Kembali" hitSlop={4}
        onPress={onKembali ?? (() => router.canGoBack() ? router.back() : router.navigate("/"))}
        style={{ width: 44, height: 44, marginLeft: -10, marginRight: -6, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="arrow-back" size={22} color={terang ? W.teks : W.putih} />
      </Pressable>}
      <View style={{ flex: 1 }}>
        <T accessibilityRole="header" ringkas berat={800} ukuran={terang || tanpaKembali ? 24 : 18} style={{ color: terang ? W.teks : W.putih, letterSpacing: -0.3 }}>{judul}</T>
        {!!sub && <T ringkas ukuran={13} style={{ color: terang ? W.redup : "#D3EBE0" }}>{sub}</T>}
      </View>
      {kanan}
      <StatusSinkron terang={terang} />
    </View>
    {children}
  </Permukaan>;
}

/** Kartu putih berisi baris-baris padat dengan garis pemisah. */
export function KartuDaftar({ children }: PropsWithChildren) {
  return <View style={styles.kartuDaftar}>{children}</View>;
}

export function BarisDaftar({ kiri, judul, status, sub, subWarna, kanan, akhir, onPress, label }: {
  kiri?: ReactNode; judul: string; status?: { teks: string; warna: string }; sub?: string; subWarna?: string; kanan?: ReactNode; akhir?: boolean; onPress?: () => void; label?: string;
}) {
  const isi = <>
    {kiri}
    <View style={{ flex: 1, minWidth: 0 }}>
      <T numberOfLines={2} berat={700} ukuran={15}>{judul}</T>
      {status && <T ukuran={13} style={{ color: status.warna }}>● {status.teks}</T>}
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
