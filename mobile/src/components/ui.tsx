import { type ComponentProps, type PropsWithChildren, type ReactNode } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { isLoaded } from "expo-font";
import { useSegments } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ActivityIndicator, FlatList, type FlatListProps, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";

export const W = {
  utama: "#047857", utamaTua: "#065F46", utamaTerang: "#059669", utamaMuda: "#DCFCE7", utamaLatar: "#F0FDF4",
  teks: "#18181B", redup: "#526174", garis: "#E4E4E7", latar: "#FAFAFA", putih: "#FFFFFF",
  merah: "#B91C1C", merahMuda: "#FEE2E2", kuning: "#92400E", kuningMuda: "#FEF3C7",
  biru: "#2349B8", biruMuda: "#E3EBFF", hadir: "#11714F", emas: "#F2B544", izinMuda: "#FFF4D6",
};

const keluarga = { 400: "Jakarta400", 500: "Jakarta500", 600: "Jakarta600", 700: "Jakarta700", 800: "Jakarta800" };
export function huruf(bobot: keyof typeof keluarga): TextStyle {
  const nama = keluarga[bobot];
  return isLoaded(nama) ? { fontFamily: nama } : { fontWeight: bobot };
}

/** Menutup area status bar supaya isi yang digulir tidak menimpa jam dan ikon HP. */
export function TiraiStatus() {
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: top, backgroundColor: W.putih }} />;
}

/** `penuh`: layar tanpa header bawaan. */
export function Layar({ children, segarkan, memuat, scrollRef, penuh }: PropsWithChildren<{ penuh?: boolean; segarkan?: () => void; memuat?: boolean; scrollRef?: ComponentProps<typeof ScrollView>["ref"] }>) {
  const { bottom } = useSafeAreaInsets();
  const [grup] = useSegments();
  const gulir = (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: W.latar }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 16 + (grup === "(tab)" ? 0 : bottom) }}
      keyboardShouldPersistTaps="handled"
      refreshControl={segarkan ? <RefreshControl refreshing={!!memuat} onRefresh={segarkan} colors={[W.utama]} /> : undefined}
    >
      {children}
    </ScrollView>
  );
  if (!penuh) return gulir;
  return <View style={{ flex: 1 }}>{gulir}<TiraiStatus /></View>;
}

/** Satu permukaan gulir untuk formulir dan baris yang dirender sesuai kebutuhan. */
export function Daftar<T extends { id: string }>({ children, contentContainerStyle, ...props }: PropsWithChildren<Omit<FlatListProps<T>, "ListHeaderComponent">>) {
  const { bottom } = useSafeAreaInsets();
  const [grup] = useSegments();
  return <FlatList {...props} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled"
    style={{ flex: 1, backgroundColor: W.latar }}
    contentContainerStyle={[{ padding: 16, gap: 12, paddingBottom: 16 + (grup === "(tab)" ? 0 : bottom) }, contentContainerStyle]}
    ListHeaderComponent={<View style={{ gap: 12 }}>{children}</View>} />;
}

export function Kartu({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[s.kartu, style]}>{children}</View>;
}

export function Judul({ children, kecil }: PropsWithChildren<{ kecil?: boolean }>) {
  return <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={[kecil ? s.judulKecil : s.judul, huruf(700)]}>{children}</Text>;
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
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2} style={{ flexShrink: 1, color: warnaTeks, ...huruf(jenis === "utama" ? 700 : 600), fontSize: jenis === "utama" ? 15 : 14 }}>{judul}</Text>
      {!memuat && ikonAkhir}
    </Pressable>
  );
}

export function Masukan({ label, sembunyikanLabel, style, ...props }: TextInputProps & { label: string; sembunyikanLabel?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      {!sembunyikanLabel && <Text maxFontSizeMultiplier={1.2} style={{ color: W.teks, fontSize: 14, ...huruf(600) }}>{label}</Text>}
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

export function Baris({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, style]}>{children}</View>;
}

export function NavTanggal({ tanggal, teks, maks, onUbah, info, infoWarna, style }: { tanggal: string; teks: string; maks: string; onUbah: (t: string) => void; info?: string; infoWarna?: string; style?: StyleProp<ViewStyle> }) {
  const geser = (n: number) => {
    const d = new Date(`${tanggal}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    onUbah(d.toISOString().slice(0, 10));
  };
  return (
    <Baris style={[s.kartu, s.navTanggal, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Hari sebelumnya" onPress={() => geser(-1)} style={s.panah}><Ionicons name="chevron-back" size={20} color={W.utama} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={teks + (info ? ", " + info : "") + (tanggal !== maks ? ", ketuk untuk kembali ke hari ini" : "")} onPress={() => onUbah(maks)} style={{ minHeight: 44, justifyContent: "center", flex: 1, alignItems: "center" }}>
        <T ringkas tebal>{teks.replace(/ \d{4}$/, "")}</T>
        {!!info && <T ringkas tebal ukuran={13} style={{ color: infoWarna ?? W.redup }}>{info}</T>}
        {!info && tanggal !== maks && <T ringkas redup ukuran={13}>Ketuk untuk kembali ke hari ini</T>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Hari berikutnya" disabled={tanggal >= maks} onPress={() => geser(1)} style={s.panah}>
        <Ionicons name="chevron-forward" size={20} color={tanggal >= maks ? "#A9BDB5" : W.utama} />
      </Pressable>
    </Baris>
  );
}

const s = StyleSheet.create({
  kartu: { backgroundColor: W.putih, borderRadius: 12, borderWidth: 1, borderColor: W.garis, padding: 16, gap: 8 },
  judul: { fontSize: 20, color: W.teks },
  judulKecil: { flexShrink: 1, fontSize: 17, color: W.teks },
  tombol: { minHeight: 48, minWidth: 48, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", borderRadius: 8, paddingVertical: 8, paddingHorizontal: 16 },
  tombolUtama: { backgroundColor: W.utama },
  tombolGaris: { backgroundColor: W.putih, borderWidth: 1, borderColor: W.garis },
  tombolBahaya: { backgroundColor: W.putih, borderWidth: 1, borderColor: W.merah },
  tombolTeks: { backgroundColor: "transparent", paddingVertical: 6, paddingHorizontal: 0, justifyContent: "flex-start" },
  masukan: { minHeight: 48, borderWidth: 1, borderColor: W.garis, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: W.teks, backgroundColor: W.putih },
  navTanggal: { padding: 6, borderRadius: 10 },
  panah: { width: 44, height: 44, borderRadius: 14, backgroundColor: W.latar, alignItems: "center", justifyContent: "center" },
});
