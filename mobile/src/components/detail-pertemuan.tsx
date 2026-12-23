import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, View } from "react-native";
import { Ket } from "@/components/jam";
import { Judul, Kartu, Layar, T, W } from "@/components/ui";
import { BarisDaftar, HeroSub, KartuDaftar } from "@/components/v2";
import { singkatMapel } from "@/lib/nama";
import { LABEL_STATUS_SISWA, type Pertemuan } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

export const teksRekap = ({ H, S, I, A }: Pertemuan["rekap"]) => `${H} H · ${S} S · ${I} I · ${A} A`;

export function DetailPertemuan({ p, ke, onKembali }: { p: Pertemuan; ke?: number; onKembali: () => void }) {
  const isi = [
    ["Kehadiran", teksRekap(p.rekap)],
    ["Materi", p.materi || "Belum diisi"],
    ["KD / Tujuan Pembelajaran", p.kd],
    ["Catatan guru", p.catatan],
    ["Guru", p.pengganti ? `${p.namaGuru.split(",")[0]}, sebagai pengganti` : null],
  ].filter(([, teks]) => teks);
  return <Layar penuh>
    <HeroSub terang judul="Detail Pertemuan" sub={`${p.kelas} · ${singkatMapel(p.mapel)}${ke ? ` · Pertemuan ${ke}` : ""}`} onKembali={onKembali} />
    <T redup ukuran={13}>{formatTanggal(p.tanggal)}, jam {teksJam(p.jamMulai, p.jamSelesai)}</T>
    {p.diperiksa && <View style={d.kunci}>
      <Ionicons name="lock-closed-outline" size={15} color={W.redup} /><T ukuran={13}>Diperiksa kepala, tidak bisa diubah</T>
    </View>}
    <Kartu style={d.kartu}>{isi.map(([label, teks], i) => <View key={label} style={[d.isi, i < isi.length - 1 && d.garis]}>
      <T redup ukuran={13}>{label}</T><T>{teks}</T>
    </View>)}</Kartu>
    {p.tidakHadir.length > 0 && <>
      <Judul kecil>Tidak hadir</Judul>
      <KartuDaftar>{p.tidakHadir.map((x, i) => <BarisDaftar key={i} akhir={i === p.tidakHadir.length - 1} judul={x.nama} sub={x.keterangan ?? "Tanpa keterangan"}
        kanan={x.status === "H" ? undefined : <Ket jenis={x.status} teks={LABEL_STATUS_SISWA[x.status]} />} />)}</KartuDaftar>
    </>}
    {!!p.catatanKepala && <View style={d.catatan}>
      <T tebal ukuran={13} style={{ color: W.utamaTua }}>Catatan kepala madrasah</T><T style={{ color: W.utamaTua }}>{p.catatanKepala}</T>
    </View>}
  </Layar>;
}

const d = StyleSheet.create({
  kunci: { flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 8, padding: 11, backgroundColor: "#F1F2F2" },
  kartu: { paddingVertical: 2, gap: 0 },
  isi: { paddingVertical: 11, gap: 3 },
  garis: { borderBottomWidth: 1, borderColor: W.garis },
  catatan: { borderRadius: 10, padding: 12, gap: 3, backgroundColor: W.utamaLatar, borderWidth: 1, borderColor: W.utamaMuda },
});
