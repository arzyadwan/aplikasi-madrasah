/** Satu pelajaran, satu kartu: warna dan bentuk yang sama di garis hari dan di layar absen. */
import Ionicons from "@expo/vector-icons/Ionicons";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ComponentProps, PropsWithChildren } from "react";
import { jamTitik } from "@/lib/waktu";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { LABEL_STATUS_SISWA, type Rekap, type StatusSiswa } from "@/lib/tipe";
import type { NamaIkon } from "./buku";
import { T, W } from "./ui";

export type RupaKartu = "nanti" | "kini" | "isi" | "lewat" | "tanpa-guru" | "ditolak" | "polos";

const PUCAT = "#EEF2F0", HIJAU_ISI = "#C9E6D7";
export const GARIS_TEGAS = "#7F958A";

/** Kuning hanya berarti belum diisi, merah hanya berarti belum ada guru atau perlu diperbaiki. */
export const RUPA: Record<RupaKartu, { latar: string; tepi: string; teks: string; redup: string }> = {
  nanti: { latar: PUCAT, tepi: PUCAT, teks: "#3C4A44", redup: W.redup },
  kini: { latar: W.putih, tepi: W.utama, teks: W.teks, redup: W.redup },
  isi: { latar: HIJAU_ISI, tepi: HIJAU_ISI, teks: "#083A25", redup: "#1E4735" },
  lewat: { latar: W.emas, tepi: W.emas, teks: W.emasTua, redup: W.emasTua },
  "tanpa-guru": { latar: W.merah, tepi: W.merah, teks: W.putih, redup: W.putih },
  ditolak: { latar: W.putih, tepi: W.merah, teks: W.teks, redup: W.redup },
  polos: { latar: W.putih, tepi: "#C6D1CB", teks: W.teks, redup: W.redup },
};

/** Garis tepi hijau berarti sedang berlangsung, sudut terpotong berarti sudah diperiksa kepala madrasah. */
export function Kartu({ rupa, berlangsung, diperiksa, tinggi, onPress, label, children }: PropsWithChildren<{
  rupa: RupaKartu; berlangsung?: boolean; diperiksa?: boolean; tinggi?: number; onPress?: () => void;
  /** Dibaca pembaca layar sebagai satu kalimat. Kosongkan bila di dalam kartu ada tombol. */
  label?: string;
}>) {
  const { latar, tepi } = RUPA[rupa];
  const gaya = [s.kartu, { minHeight: tinggi, backgroundColor: latar, borderColor: berlangsung ? W.utama : tepi }];
  const isi = <>{children}{diperiksa && <Svg width={23} height={23} style={s.sudut}><Path d="M0 0H23V23Z" fill={W.putih} /></Svg>}</>;
  return onPress
    ? <Pressable accessible={!!label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [gaya, pressed && { opacity: 0.75 }]}>{isi}</Pressable>
    : <View accessible={!!label} accessibilityLabel={label} style={gaya}>{isi}</View>;
}

/** Satu pelajaran di daftar mana pun: jam di kiri, kartunya di kanan, sama seperti di garis hari. */
export function BarisKartu({ mulai, selesai, judul, mapel, ket, children, ...kartu }: ComponentProps<typeof Kartu> & { mulai?: string; selesai?: string; judul: string; mapel?: string; ket?: string }) {
  const r = RUPA[kartu.rupa];
  return <View style={s.barisKartu}>
    <View style={{ width: 47, paddingTop: 9 }}>
      <T ringkas berat={700} ukuran={14.5}>{jamTitik(mulai)}</T>
      {!!selesai && <T ringkas redup ukuran={13}>{jamTitik(selesai)}</T>}
    </View>
    <View style={{ flex: 1, minWidth: 0 }}><Kartu {...kartu}>
      <T numberOfLines={2} berat={800} ukuran={17.5} style={{ color: r.teks }}>{judul}{!!mapel && <T berat={500} ukuran={15} style={{ color: r.redup }}>{"  "}{mapel}</T>}</T>
      {!!ket && <T numberOfLines={2} ukuran={14.5} style={{ color: r.redup }}>{ket}</T>}
      {children}
    </Kartu></View>
  </View>;
}

/** Istirahat di antara dua kartu. */
export function SelaKartu({ mulai, teks, kini }: { mulai: string; teks: string; kini?: boolean }) {
  return <View accessible style={[s.barisKartu, { alignItems: "center" }]}>
    <T ringkas berat={700} ukuran={14.5} style={{ width: 47, color: kini ? W.utamaTua : W.redup }}>{jamTitik(mulai)}</T>
    <View style={s.sela}><T berat={kini ? 700 : 400} ukuran={14.5} style={{ color: kini ? W.utamaTua : W.redup }}>{teks}</T></View>
  </View>;
}

/** Celah istirahat di dalam kartu pelajaran yang melewatinya. */
export function CelahIstirahat({ teks, sekarang }: { teks: string; sekarang?: boolean }) {
  return <View style={s.celah}><T berat={sekarang ? 700 : 400} ukuran={14} style={{ color: sekarang ? W.utamaTua : W.redup }}>{teks}</T></View>;
}

export function TombolKartu({ judul, label, ikon, jenis = "utama", nonaktif, memuat, onPress }: {
  judul: string; label?: string; ikon?: NamaIkon; jenis?: "utama" | "putih" | "garis"; nonaktif?: boolean; memuat?: boolean; onPress: () => void;
}) {
  const [latar, tepi, warna] = nonaktif ? ["#DFE6E3", "#DFE6E3", W.redup] : { utama: [W.utama, W.utama, W.putih], putih: [W.putih, W.putih, W.utamaTua], garis: [W.putih, GARIS_TEGAS, W.utamaTua] }[jenis];
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? judul} accessibilityState={{ disabled: !!(nonaktif || memuat), busy: !!memuat }} disabled={nonaktif || memuat} onPress={onPress}
    style={({ pressed }) => [s.tombol, { backgroundColor: latar, borderColor: tepi }, (pressed || memuat) && { opacity: 0.8 }]}>
    {memuat ? <ActivityIndicator color={warna} /> : ikon && <Ionicons name={ikon} size={21} color={warna} />}
    <T ringkas berat={800} ukuran={16.5} style={{ color: warna }}>{judul}</T>
  </Pressable>;
}

/** Tombol berupa tulisan, untuk pilihan yang jarang dipakai. */
export function TautanKartu({ judul, warna = W.utamaTua, tengah, onPress }: { judul: string; warna?: string; tengah?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.tautan, tengah && { alignItems: "center" }, pressed && { opacity: 0.6 }]}>
    <T berat={700} ukuran={14.5} style={{ color: warna }}>{judul}</T>
  </Pressable>;
}

/** S biru penuh, I biru bergaris, A merah: hurufnya selalu ada, jadi tidak bergantung pada warna. */
export function TandaSiswa({ status, jumlah = 1, ukuran = 20 }: { status: "S" | "I" | "A"; jumlah?: number; ukuran?: number }) {
  const warna = status === "A" ? W.merah : W.biru, izin = status === "I";
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
    <View style={{ width: ukuran, height: ukuran, borderRadius: 4, borderWidth: 2, borderColor: warna, backgroundColor: izin ? W.putih : warna, alignItems: "center", justifyContent: "center" }}>
      <T berat={800} ukuran={ukuran * 0.62} style={{ color: izin ? warna : W.putih, lineHeight: ukuran * 0.8 }}>{status}</T>
    </View>
    {jumlah > 1 && <T berat={700} ukuran={13.5} style={{ color: RUPA.isi.teks }}>{jumlah}</T>}
  </View>;
}

const TIDAK_MASUK = ["S", "I", "A"] as const;

/** "1 sakit, 2 alpa" */
export const teksTidakMasuk = (r: Rekap) => TIDAK_MASUK.filter((k) => r[k]).map((k) => `${r[k]} ${LABEL_STATUS_SISWA[k as StatusSiswa].toLowerCase()}`).join(", ");

/** "20 hadir" diikuti tanda yang tidak masuk. */
export function RekapKartu({ r }: { r: Rekap }) {
  return <View style={s.rekap}>
    <T berat={600} ukuran={14.5} style={{ color: RUPA.isi.teks }}>{r.H} hadir</T>
    {TIDAK_MASUK.map((k) => r[k] > 0 && <TandaSiswa key={k} status={k} jumlah={r[k]} />)}
  </View>;
}

/** Kepala layar tampilan kartu berwarna putih, jadi jam dan ikon HP digelapkan selama layarnya tampil. */
export function BarGelap() {
  return useIsFocused() ? <StatusBar style="dark" /> : null;
}

const s = StyleSheet.create({
  kartu: { borderWidth: 3, borderRadius: 5, paddingVertical: 8, paddingHorizontal: 11 },
  barisKartu: { flexDirection: "row", gap: 8, paddingLeft: 14, paddingRight: 14, paddingBottom: 6 },
  sela: { flex: 1, minHeight: 30, justifyContent: "center", borderTopWidth: 1, borderBottomWidth: 1, borderColor: W.garis },
  sudut: { position: "absolute", top: -3, right: -3 },
  celah: { marginHorizontal: -11, marginVertical: 8, paddingHorizontal: 11, minHeight: 28, justifyContent: "center", borderTopWidth: 1, borderBottomWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
  tombol: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 7, borderWidth: 2 },
  tautan: { minHeight: 44, justifyContent: "center" },
  rekap: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 7, rowGap: 3 },
});
