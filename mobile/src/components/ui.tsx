import { type ComponentProps, type PropsWithChildren, type ReactNode } from "react";
import { isLoaded } from "expo-font";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle,
} from "react-native";

export const W = {
  utama: "#047857", utamaTua: "#065F46", utamaTerang: "#059669", utamaMuda: "#DCF5E7", utamaLatar: "#F0FAF4",
  teks: "#17201D", redup: "#51605A", garis: "#D9E0DD", tepi: "#9FB0A8", latar: "#FFFFFF", putih: "#FFFFFF",
  merah: "#B91C1C", merahMuda: "#FEE2E2", kuning: "#92400E", kuningMuda: "#FDF0D0", coklat: "#6D3A08",
  biru: "#2349B8", biruMuda: "#E3EBFF", hadir: "#11714F", emas: "#F2B544", emasTua: "#3D2600", izinMuda: "#FFF4D6",
};

const keluarga = { 400: "Jakarta400", 500: "Jakarta500", 600: "Jakarta600", 700: "Jakarta700", 800: "Jakarta800" };
export function huruf(bobot: keyof typeof keluarga): TextStyle {
  const nama = keluarga[bobot];
  return isLoaded(nama) ? { fontFamily: nama } : { fontWeight: bobot };
}

/** Menutup area status bar supaya isi yang digulir tidak menimpa jam dan ikon HP. */
export function TiraiStatus({ warna = W.utamaTua }: { warna?: string }) {
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: top, backgroundColor: warna }} />;
}

export function T({ children, redup, tebal, berat, style, ukuran, ringkas, ...baris }: PropsWithChildren<Pick<ComponentProps<typeof Text>, "numberOfLines" | "ellipsizeMode" | "accessibilityRole"> & { ringkas?: boolean; redup?: boolean; tebal?: boolean; berat?: keyof typeof keluarga; ukuran?: number; style?: StyleProp<TextStyle> }>) {
  return (
    <Text numberOfLines={ringkas ? 1 : undefined} adjustsFontSizeToFit={ringkas} minimumFontScale={0.8} {...baris} maxFontSizeMultiplier={ringkas || tebal || (ukuran && ukuran <= 13) ? 1.2 : 1.3} style={[{ flexShrink: 1, color: redup ? W.redup : W.teks, fontSize: ukuran ?? 14, ...huruf(berat ?? (tebal ? (ukuran && ukuran >= 16 ? 700 : 600) : 400)) }, style]}>
      {children}
    </Text>
  );
}

type JenisTombol = "utama" | "garis" | "bahaya" | "teks";

export function Tombol({ judul, onPress, jenis = "utama", memuat, nonaktif, terpilih, ikon, ikonAkhir, testID }: {
  judul: string; onPress: () => void; jenis?: JenisTombol; memuat?: boolean; nonaktif?: boolean; terpilih?: boolean; ikon?: ReactNode; ikonAkhir?: ReactNode; testID?: string;
}) {
  const mati = nonaktif || memuat;
  const gaya = jenis === "utama" ? s.tombolUtama : jenis === "garis" ? s.tombolGaris : jenis === "bahaya" ? s.tombolBahaya : s.tombolTeks;
  const warnaTeks = jenis === "utama" ? W.putih : jenis === "bahaya" ? W.merah : W.utama;
  return (
    <Pressable hitSlop={2} testID={testID} accessibilityRole="button" accessibilityLabel={judul} accessibilityState={{ selected: terpilih, disabled: !!mati }} disabled={mati} onPress={onPress}
      style={({ pressed }) => [s.tombol, gaya, mati && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}>
      {memuat ? <ActivityIndicator color={warnaTeks} /> : ikon}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2} style={{ flexShrink: 1, color: warnaTeks, ...huruf(jenis === "utama" ? 700 : 600), fontSize: jenis === "teks" ? 15 : 16.5 }}>{judul}</Text>
      {!memuat && ikonAkhir}
    </Pressable>
  );
}

export function Masukan({ label, sembunyikanLabel, style, ...props }: TextInputProps & { label: string; sembunyikanLabel?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      {!sembunyikanLabel && <Text maxFontSizeMultiplier={1.2} style={{ color: W.teks, fontSize: 15, ...huruf(600) }}>{label}</Text>}
      <TextInput maxFontSizeMultiplier={1.3} accessibilityLabel={label} placeholderTextColor={W.redup} style={[s.masukan, huruf(500), props.multiline && { minHeight: 64, textAlignVertical: "top" }, style]} {...props} />
    </View>
  );
}

export type JenisPesan = "ok" | "galat" | "antre" | "info";
export function Pesan({ jenis, teks }: { jenis: JenisPesan; teks: string }) {
  const [bg, fg] = jenis === "ok" ? [W.utamaLatar, W.utamaTua] : jenis === "galat" ? [W.merahMuda, W.merah] : jenis === "antre" ? [W.kuningMuda, W.kuning] : [W.biruMuda, W.biru];
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: bg, borderRadius: 12, padding: 12 }}>
      <Text maxFontSizeMultiplier={1.3} style={{ color: fg, fontSize: 14, ...huruf(500) }}>{teks}</Text>
    </View>
  );
}

export function Memuat({ teks = "Memuat data…" }: { teks?: string }) {
  return <View style={{ padding: 16, alignItems: "center" }}><ActivityIndicator size="large" color={W.utama} /><Text maxFontSizeMultiplier={1.3} accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: W.teks }}>{teks}</Text></View>;
}

const s = StyleSheet.create({
  tombol: { minHeight: 54, minWidth: 48, flexDirection: "row", gap: 9, alignItems: "center", justifyContent: "center", borderRadius: 15, paddingVertical: 8, paddingHorizontal: 16 },
  tombolUtama: { backgroundColor: W.utama },
  tombolGaris: { backgroundColor: W.putih, borderWidth: 1.5, borderColor: W.tepi },
  tombolBahaya: { backgroundColor: W.putih, borderWidth: 1.5, borderColor: W.merah },
  tombolTeks: { minHeight: 48, backgroundColor: "transparent", paddingVertical: 6, paddingHorizontal: 0, justifyContent: "flex-start" },
  masukan: { minHeight: 50, borderWidth: 1.5, borderColor: W.tepi, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, color: W.teks, backgroundColor: W.putih },
});
