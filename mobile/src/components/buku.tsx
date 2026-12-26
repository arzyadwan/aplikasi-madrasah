/**
 * Bagian layar yang dipakai bersama: kepala putih, baris daftar bergaris tipis, dan kaki dengan satu tombol utama.
 * Garis ganda di tabel meniru buku absen cetak.
 */
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, useIsFocused, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { aturLantai, tutupKabar, useKabar } from "@/lib/kabar";
import { inisialNama } from "@/lib/nama";
import { usePapanKetik } from "@/lib/papan-ketik";
import { tambahHari } from "@/lib/waktu";
import { StatusSinkron } from "./status-sinkron";
import { T, W } from "./ui";
import { getar } from "./v2";

export type NamaIkon = keyof typeof Ionicons.glyphMap;

/** Kembali ke layar sebelumnya, atau Beranda bila layar ini dibuka langsung. */
export function kembali() {
  if (router.canGoBack()) router.back();
  else router.navigate("/");
}

/** Kepala putih. `akar`: layar yang dibuka dari menu bawah, tanpa tombol kembali. */
export function Kepala({ judul, sub, akar, kanan, onKembali = kembali }: { judul: string; sub?: string; akar?: boolean; kanan?: ReactNode; onKembali?: () => void }) {
  const { top } = useSafeAreaInsets(), terlihat = useIsFocused();
  return <View style={[g.kepala, { paddingTop: top + 6 }]}>
    {terlihat && <StatusBar style="dark" />}
    {!akar && <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={onKembali} style={g.balik}><Ionicons name="arrow-back" size={24} color={W.utamaTua} /></Pressable>}
    <View style={{ flex: 1, minWidth: 0, paddingLeft: akar ? 14 : 0 }}>
      <T accessibilityRole="header" ringkas berat={800} ukuran={23} style={{ color: W.utamaTua, letterSpacing: -0.5 }}>{judul}</T>
      {!!sub && <T redup ringkas ukuran={14.5}>{sub}</T>}
    </View>
    {kanan}
    <StatusSinkron warna={W.utamaTua} />
  </View>;
}

/** Panah hari sebelumnya dan berikutnya di kepala layar. */
export function GeserTanggal({ tanggal, maks, onUbah }: { tanggal: string; maks: string; onUbah: (t: string) => void }) {
  return <View style={{ flexDirection: "row" }}>{([[-1, "chevron-back", "Hari sebelumnya"], [1, "chevron-forward", "Hari berikutnya"]] as const).map(([n, ikon, label]) => {
    const mati = n > 0 && tanggal >= maks;
    return <Pressable key={n} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: mati }} disabled={mati}
      onPress={() => { getar(); onUbah(tambahHari(tanggal, n)); }} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: mati ? 0.35 : 1 }}>
      <Ionicons name={ikon} size={22} color={W.utamaTua} />
    </Pressable>;
  })}</View>;
}

/** Badan layar: kepala dan kaki diam, isinya digulir. */
export function LayarBuku({ kepala, kaki, children, segarkan, memuat, scrollRef }: PropsWithChildren<{
  kepala?: ReactNode; kaki?: ReactNode; segarkan?: () => void; memuat?: boolean; scrollRef?: ComponentProps<typeof ScrollView>["ref"];
}>) {
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: W.putih }} behavior="padding">
    {kepala}
    <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled"
      refreshControl={segarkan ? <RefreshControl refreshing={!!memuat} onRefresh={segarkan} colors={[W.utama]} /> : undefined}>
      {children}
    </ScrollView>
    {kaki}
  </KeyboardAvoidingView>;
}

export function JudulBagian({ children, kanan }: { children: string; kanan?: string | number }) {
  return <View style={g.judul}>
    <T accessibilityRole="header" berat={700} ukuran={17.5}>{children}</T>
    {kanan != null && kanan !== "" && <T redup ukuran={14.5}>{kanan}</T>}
  </View>;
}

export type NadaTanda = "baik" | "penting" | "perhatian" | "salah" | "biasa";
const NADA: Record<NadaTanda, { warna: string; berat: 400 | 600 | 700 }> = {
  baik: { warna: W.utamaTua, berat: 400 }, penting: { warna: W.utamaTua, berat: 700 }, perhatian: { warna: W.kuning, berat: 700 },
  salah: { warna: W.merah, berat: 700 }, biasa: { warna: W.redup, berat: 400 },
};
export type IsiTanda = { teks: string; nada?: NadaTanda; ikon?: NamaIkon };
export const TANDA = {
  periksa: { teks: "Sudah diperiksa", ikon: "lock-closed" }, kirim: { teks: "Terkirim", nada: "baik", ikon: "checkmark-circle" },
  tunggu: { teks: "Menunggu sinyal", nada: "perhatian", ikon: "time" }, tolak: { teks: "Perlu diperbaiki", nada: "salah", ikon: "alert-circle" },
} satisfies Record<string, IsiTanda>;

/** Keterangan kecil: selalu tulisan, warnanya hanya penguat. */
export function Tanda({ teks, nada = "biasa", ikon }: IsiTanda) {
  const { warna, berat } = NADA[nada];
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 }}>
    {ikon && <Ionicons name={ikon} size={16} color={warna} />}
    <T ukuran={14.5} berat={berat} style={{ color: warna }}>{teks}</T>
  </View>;
}

export function Daftar({ children }: PropsWithChildren) {
  return <View style={g.daftar}>{children}</View>;
}

/** Satu baris daftar. Tanda panah hanya muncul bila barisnya bisa diketuk. */
export function Lis({ kiri, ikon, judul, tambahan, tanda = [], kini, pudar, kanan, onPress, label, terbuka }: {
  kiri?: ReactNode; ikon?: NamaIkon; judul: string; tambahan?: string; tanda?: (IsiTanda | false | null | undefined)[]; /** Sedang berlangsung */ kini?: boolean; pudar?: boolean;
  kanan?: ReactNode; onPress?: () => void; label?: string; /** Baris yang membuka isi di bawahnya */ terbuka?: boolean;
}) {
  const isiTanda = tanda.filter((x) => !!x);
  const bacaan = label ?? [judul, tambahan, ...isiTanda.map((x) => x.teks)].filter(Boolean).join(", ");
  const isi = <>
    {kini && <View style={g.penandaKini} />}
    {kiri ?? (ikon && <View style={{ width: 34, alignItems: "center" }}><Ionicons name={ikon} size={23} color={isiTanda.some((x) => x.nada === "salah") ? W.merah : W.utamaTua} /></View>)}
    <View style={{ flex: 1, minWidth: 0 }}>
      <T numberOfLines={2} berat={pudar ? 600 : 700} ukuran={17.5} style={pudar && { color: W.redup }}>{judul}{!!tambahan && <T ukuran={15.5} berat={500} style={pudar ? { color: W.redup } : undefined}>{"  "}{tambahan}</T>}</T>
      {isiTanda.length > 0 && <View style={g.tanda}>{isiTanda.map((x) => <Tanda key={x.teks} {...x} />)}</View>}
    </View>
    {kanan}
    {onPress && <Ionicons name={terbuka == null ? "chevron-forward" : terbuka ? "chevron-up" : "chevron-down"} size={19} color={W.redup} />}
  </>;
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={bacaan} accessibilityState={terbuka == null ? undefined : { expanded: terbuka }} onPress={onPress}
      style={({ pressed }) => [g.lis, kini && { backgroundColor: W.utamaMuda }, pressed && { backgroundColor: "#EEF2F0" }]}>{isi}</Pressable>
    : <View accessible accessibilityLabel={bacaan} style={g.lis}>{isi}</View>;
}

export function Lingkar({ nama, nada = "abu", besar }: { nama: string; nada?: "abu" | "hijau" | "kuning"; besar?: boolean }) {
  const [latar, warna] = besar ? [W.utamaTua, W.putih] : { abu: ["#E6EBE9", "#33473F"], hijau: [W.utamaMuda, W.utamaTua], kuning: [W.emas, W.emasTua] }[nada];
  const s = besar ? 72 : 44;
  return <View importantForAccessibility="no-hide-descendants" style={{ width: s, height: s, borderRadius: 7, backgroundColor: latar, alignItems: "center", justifyContent: "center" }}>
    <T berat={700} ukuran={besar ? 23 : 14.5} style={{ color: warna }}>{inisialNama(nama)}</T>
  </View>;
}

/** Label status siswa atau pegawai yang tidak masuk. */
export function Cap({ status, teks }: { status: "S" | "I" | "A"; teks: string }) {
  const [latar, warna] = { S: [W.biru, W.putih], I: [W.putih, W.biru], A: [W.merah, W.putih] }[status];
  return <View style={{ backgroundColor: latar, borderWidth: 2, borderColor: status === "A" ? W.merah : W.biru, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 1 }}><T berat={700} ukuran={14} style={{ color: warna }}>{teks}</T></View>;
}

/** Deretan pilihan sejajar, untuk dua sampai lima pilihan pendek. */
export function Pilih<K extends string>({ pilihan, nilai, onUbah }: { pilihan: { kunci: K; label: string }[]; nilai: K; onUbah: (k: K) => void }) {
  return <View accessibilityRole="tablist" style={g.pilih}>{pilihan.map((p) => {
    const aktif = p.kunci === nilai;
    return <Pressable key={p.kunci} accessibilityRole="tab" accessibilityState={{ selected: aktif }} accessibilityLabel={p.label}
      onPress={() => { if (!aktif) { getar(); onUbah(p.kunci); } }} style={[g.pilihan, aktif && g.pilihanAktif]}>
      <T ringkas berat={aktif ? 800 : 600} ukuran={14.5} style={{ color: aktif ? W.utamaTua : W.redup }}>{p.label}</T>
    </Pressable>;
  })}</View>;
}

/** Tombol yang membuka lembar pilihan, dengan nama pilihannya di atas. */
export function Pemilih({ label, nilai, onPress }: { label: string; nilai: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${nilai}. Ketuk untuk mengganti`} onPress={onPress} style={g.pemilih}>
    <View style={{ flex: 1 }}><T redup ukuran={13}>{label}</T><T ringkas berat={700} ukuran={16.5}>{nilai}</T></View>
    <Ionicons name="chevron-down" size={18} color={W.redup} />
  </Pressable>;
}

/** Satu pilihan di dalam lembar; yang sedang dipakai bercentang. */
export function Opsi({ teks, dipilih, sibuk, onPress }: { teks: string; dipilih: boolean; sibuk?: boolean; onPress: () => void }) {
  return <Pressable style={g.opsi} accessibilityRole="button" accessibilityState={{ selected: dipilih, disabled: !!sibuk }} disabled={sibuk} onPress={onPress}>
    <T berat={dipilih ? 800 : 600} ukuran={17} style={{ flex: 1, color: dipilih ? W.utamaTua : W.teks }}>{teks}</T>
    {dipilih && <Ionicons name="checkmark" size={23} color={W.utamaTua} />}
  </Pressable>;
}

/** Garis ganda di bawah kepala tabel, seperti buku absen cetak. */
export function GarisGanda() {
  return <View style={g.garisGanda} />;
}

/** Kaki layar: keterangan singkat di kiri, satu tombol utama di kanan. */
export function Kaki({ judul, sub, galat, tombol, children }: PropsWithChildren<{
  judul?: string; sub?: string; galat?: boolean; tombol?: { judul: string; ikon?: NamaIkon; onPress: () => void; nonaktif?: boolean; memuat?: boolean };
}>) {
  const { bottom } = useSafeAreaInsets();
  const diTab = useSegments()[0] === "(tab)"; // di sana tab bawah sudah memberi jarak aman
  const mengetik = usePapanKetik(); // jarak aman Android ikut menghitung papan ketik, padahal LayarBuku sudah menggeser
  const [tinggi, setTinggi] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!diTab) return;
    aturLantai(tinggi);
    return () => aturLantai(0);
  }, [diTab, tinggi]));
  return <View onLayout={(e) => setTinggi(Math.round(e.nativeEvent.layout.height))} style={[g.kaki, { paddingBottom: diTab || mengetik ? 14 : Math.max(14, bottom + 8) }]}>
    {!!judul && <View accessibilityLiveRegion="polite" style={{ flex: 1, minWidth: 0 }}>
      <T numberOfLines={2} berat={700} ukuran={15.5} style={galat ? { color: W.merah } : undefined}>{judul}</T>
      {!!sub && <T redup numberOfLines={2} ukuran={14}>{sub}</T>}
    </View>}
    {tombol && <Pressable accessibilityRole="button" accessibilityLabel={tombol.judul} accessibilityState={{ disabled: !!(tombol.nonaktif || tombol.memuat), busy: !!tombol.memuat }}
      disabled={tombol.nonaktif || tombol.memuat} onPress={tombol.onPress}
      style={({ pressed }) => [g.tombolKaki, !judul && { flex: 1 }, tombol.nonaktif && { backgroundColor: "#DFE6E3" }, (pressed || tombol.memuat) && { opacity: 0.8 }]}>
      <T ringkas berat={700} ukuran={16.5} style={{ color: tombol.nonaktif ? "#5C6A64" : W.putih }}>{tombol.memuat ? "Menyimpan…" : tombol.judul}</T>
      {tombol.ikon && !tombol.memuat && <Ionicons name={tombol.ikon} size={18} color={tombol.nonaktif ? "#5C6A64" : W.putih} />}
    </Pressable>}
    {children}
  </View>;
}

/** Lembar yang naik dari bawah; ditutup dengan mengetuk luarnya atau tombol kembali HP. */
export function Lembar({ buka, onTutup, judul, children }: PropsWithChildren<{ buka: boolean; onTutup: () => void; judul?: string }>) {
  const { bottom } = useSafeAreaInsets();
  return <Modal visible={buka} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onTutup}>
    <View style={{ flex: 1, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={onTutup} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(12,28,21,0.55)" }]} />
      <View accessibilityViewIsModal style={g.lembar}>
        <View style={g.gagang} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingHorizontal: 18, paddingBottom: bottom + 24 }}>
          {!!judul && <T accessibilityRole="header" berat={800} ukuran={21}>{judul}</T>}
          {children}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

/** Keadaan kosong: menjelaskan mengapa kosong, bukan hanya "tidak ada data". */
export function Habis({ ikon = "checkmark-circle", judul, ket, children }: PropsWithChildren<{ ikon?: NamaIkon; judul: string; ket?: string }>) {
  return <View style={{ alignItems: "center", gap: 6, paddingTop: 96, paddingHorizontal: 36 }}>
    <Ionicons name={ikon} size={54} color={W.utama} />
    <T berat={700} ukuran={19} style={{ textAlign: "center" }}>{judul}</T>
    {!!ket && <T redup ukuran={15} style={{ textAlign: "center" }}>{ket}</T>}
    {children}
  </View>;
}

/** Ruang bertepi untuk pesan, formulir, dan tombol di antara daftar yang selebar layar. */
export function Ruang({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[{ paddingHorizontal: 16, paddingTop: 14, gap: 12 }, style]}>{children}</View>;
}

/** Dipasang sekali di akar aplikasi. */
export function Kabar() {
  const { kabar, lantai } = useKabar();
  const { bottom } = useSafeAreaInsets();
  if (!kabar) return null;
  return <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[g.kabar, { bottom: bottom + 84 + lantai }]}>
    <T berat={600} ukuran={15.5} style={{ flex: 1, color: W.putih }}>{kabar.teks}</T>
    {kabar.aksi && <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { const { lakukan } = kabar.aksi!; tutupKabar(); lakukan(); }} style={{ minHeight: 44, justifyContent: "center", paddingLeft: 12 }}>
      <T berat={800} ukuran={15.5} style={{ color: W.emas }}>{kabar.aksi.label}</T>
    </Pressable>}
  </View>;
}

const g = StyleSheet.create({
  kepala: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 4, paddingRight: 12, paddingBottom: 8, backgroundColor: W.putih },
  balik: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  judul: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: 12, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 8 },
  daftar: { borderTopWidth: 1, borderColor: W.garis },
  lis: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 70, paddingVertical: 10, paddingLeft: 18, paddingRight: 14, borderBottomWidth: 1, borderColor: W.garis },
  penandaKini: { position: "absolute", left: 0, top: 0, bottom: 0, width: 5, backgroundColor: W.utama },
  tanda: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 1, marginTop: 1 },
  pilih: { flexDirection: "row", gap: 5 },
  pilihan: { flex: 1, minHeight: 44, borderRadius: 7, borderWidth: 2, borderColor: "#EEF2F0", backgroundColor: "#EEF2F0", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  pilihanAktif: { backgroundColor: W.putih, borderColor: W.utama },
  pemilih: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56, paddingHorizontal: 14, paddingVertical: 7, borderWidth: 1.5, borderColor: W.tepi, borderRadius: 7, backgroundColor: W.putih },
  opsi: { flexDirection: "row", gap: 8, minHeight: 54, alignItems: "center", borderBottomWidth: 1, borderColor: W.garis },
  garisGanda: { height: 3, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#7F9A8F" },
  kaki: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, paddingLeft: 16, paddingRight: 14, borderTopWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
  tombolKaki: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, minHeight: 52, paddingHorizontal: 20, borderRadius: 7, backgroundColor: W.utama },
  lembar: { maxHeight: "88%", borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: W.putih },
  gagang: { width: 40, height: 4, borderRadius: 2, marginVertical: 10, alignSelf: "center", backgroundColor: "#C9D2CE" },
  kabar: { position: "absolute", left: 14, right: 14, flexDirection: "row", alignItems: "center", minHeight: 54, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 7, backgroundColor: W.teks },
});
