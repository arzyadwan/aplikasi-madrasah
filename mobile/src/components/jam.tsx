import { StyleSheet, View } from "react-native";
import { teksJam } from "@/lib/waktu";
import type { KeadaanJadwal, StatusSiswa } from "@/lib/tipe";
import { T, W } from "./ui";

export const WARNA_SISWA: Record<StatusSiswa, { latar: string; teks: string; kuat: string }> = {
  H: { latar: W.utamaMuda, teks: W.utama, kuat: W.utama },
  S: { latar: W.biruMuda, teks: W.biru, kuat: W.biru },
  I: { latar: W.kuningMuda, teks: W.kuning, kuat: "#B45309" },
  A: { latar: W.merahMuda, teks: W.merah, kuat: W.merah },
};

export type JenisKet = "ok" | "merah" | "emas" | "abu" | "S" | "I" | "A";
const KET: Record<JenisKet, [string, string]> = {
  ok: [W.utamaMuda, W.utama], merah: [W.merahMuda, W.merah], emas: ["#FFEBC2", "#5E3B00"], abu: ["#E9EEEB", "#4C5E57"],
  S: [W.biruMuda, W.biru], I: [W.kuningMuda, W.kuning], A: [W.merahMuda, W.merah],
};

/** Keterangan status singkat di ujung baris. */
export function Ket({ jenis, teks }: { jenis: JenisKet; teks: string }) {
  const [latar, warna] = KET[jenis];
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 4, paddingVertical: 4 }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: warna, borderWidth: 1, borderColor: latar }} />
    <T numberOfLines={1} berat={700} ukuran={13} style={{ color: warna }}>{teks}</T>
  </View>;
}

export type KeadaanBlok = KeadaanJadwal | "MENUNGGU" | "DITOLAK";
export type BlokJam = { id: string; mulai: number; selesai: number; teks: string; keadaan: KeadaanBlok };
const BLOK: Record<KeadaanBlok, { latar: string; teks: string; garis: string }> = {
  TERISI: { latar: "#CBEBDC", teks: W.utama, garis: "#CBEBDC" },
  BERJALAN: { latar: W.putih, teks: W.utamaTua, garis: W.utama },
  LEWAT: { latar: W.kuningMuda, teks: W.kuning, garis: W.kuningMuda },
  NANTI: { latar: W.putih, teks: W.redup, garis: W.garis },
  MENUNGGU: { latar: W.kuningMuda, teks: W.kuning, garis: W.kuning },
  DITOLAK: { latar: W.merahMuda, teks: W.merah, garis: W.merah },
};
const NAMA_KEADAAN: Record<KeadaanBlok, string> = { TERISI: "terkirim", BERJALAN: "sedang berjalan", LEWAT: "lewat, belum diisi", NANTI: "nanti", MENUNGGU: "menunggu dikirim", DITOLAK: "perlu diperbaiki" };

/** Pita jam pelajaran milik satu guru, untuk latar terang. */
export function PitaJam({ jumlah, blok }: { jumlah: number; blok: BlokJam[] }) {
  const urut = [...blok].sort((a, b) => a.mulai - b.mulai);
  const isi: ({ jam: number } | BlokJam)[] = [];
  let jam = 1;
  for (const b of urut) {
    if (b.mulai < jam) continue; // jadwal bertumpuk: yang pertama saja yang digambar
    while (jam < b.mulai) isi.push({ jam: jam++ });
    isi.push(b);
    jam = b.selesai + 1;
  }
  while (jam <= jumlah) isi.push({ jam: jam++ });
  return <View accessible accessibilityLabel={urut.map(b => `Jam ${teksJam(b.mulai, b.selesai)} ${b.teks}, ${NAMA_KEADAAN[b.keadaan]}`).join(". ")}>
    <View style={g.baris}>{isi.map(b => "id" in b
      ? <View key={b.id} style={[g.blok, { flex: b.selesai - b.mulai + 1, backgroundColor: BLOK[b.keadaan].latar, borderColor: BLOK[b.keadaan].garis }]}>
        <T numberOfLines={1} berat={700} ukuran={14} style={{ color: BLOK[b.keadaan].teks }}>{b.teks}</T>
      </View>
      : <View key={b.jam} style={[g.blok, g.kosong]} />)}</View>
    <View style={[g.baris, { marginTop: 4 }]}>{isi.map(b => "id" in b
      ? <View key={b.id} style={{ flex: b.selesai - b.mulai + 1, flexDirection: "row" }}>
        {Array.from({ length: b.selesai - b.mulai + 1 }, (_, i) => <T key={i} ukuran={13} style={g.angka}>{b.mulai + i}</T>)}
      </View>
      : <T key={b.jam} ukuran={13} style={g.angka}>{b.jam}</T>)}</View>
  </View>;
}

const g = StyleSheet.create({
  baris: { flexDirection: "row", gap: 4 },
  blok: { height: 46, borderRadius: 9, borderWidth: 1.5, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
  kosong: { flex: 1, backgroundColor: "#F1F2F2", borderColor: "#F1F2F2" },
  angka: { flex: 1, textAlign: "center", color: W.redup },
});
