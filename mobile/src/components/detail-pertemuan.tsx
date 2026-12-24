import { View } from "react-native";
import { Cap, JudulBagian, Kepala, LayarBuku, Ruang, Tanda, TANDA } from "@/components/buku";
import { T, W } from "@/components/ui";
import { tanpaGelar } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, teksRekap, type Pertemuan } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

/** Siapa yang mengajar, bila bukan guru yang tertera di jadwal. */
export function teksPengganti(p: Pertemuan, saya: string) {
  if (!p.pengganti) return "";
  if (p.namaGuru !== saya) return `Diisi ${tanpaGelar(p.namaGuru)} sebagai pengganti`;
  return p.menggantikan ? `Menggantikan ${tanpaGelar(p.menggantikan)}` : "Mengajar sebagai pengganti";
}

export function DetailPertemuan({ p, ke, onKembali }: { p: Pertemuan; ke?: number; onKembali: () => void }) {
  const { pengguna } = useSaya();
  const pengganti = teksPengganti(p, pengguna.nama);
  const isi = [
    ["Jam pelajaran", `${p.waktu ? `${p.waktu.replace(/:/g, ".")}, ` : ""}jam ke-${teksJam(p.jamMulai, p.jamSelesai)}`],
    ["Materi", p.materi || "Belum diisi"],
    ["Kehadiran", teksRekap(p.rekap)],
    ["KD atau tujuan pembelajaran", p.kd],
    ["Catatan guru", p.catatan],
  ];
  return <LayarBuku kepala={<Kepala judul={`${p.kelas}, ${p.mapel}`}
    sub={`${ke == null ? "" : `Pertemuan ke-${ke}, `}${formatTanggal(p.tanggal).replace(/ \d{4}$/, "").replace(",", "")}`} onKembali={onKembali} />}>
    <Ruang style={{ padding: 18, gap: 11 }}>
      <Tanda {...(p.diperiksa ? TANDA.periksa : TANDA.kirim)} />
      {!!pengganti && <Tanda nada="perhatian" teks={pengganti} />}
      {isi.map(([label, teks]) => teks ? <View key={label} style={{ gap: 3 }}>
        <T redup ukuran={14.5}>{label}</T><T berat={600} ukuran={17}>{teks}</T>
      </View> : null)}
      {!!p.catatanKepala && <View style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 13, backgroundColor: W.utamaMuda }}>
        <T ukuran={14.5} style={{ color: W.utamaTua }}>Catatan kepala madrasah</T>
        <T berat={600} style={{ color: W.utamaTua }}>{p.catatanKepala}</T>
      </View>}
    </Ruang>
    {!!p.tidakHadir.length && <>
      <JudulBagian>Siswa tidak masuk</JudulBagian>
      <Ruang style={{ paddingHorizontal: 18, paddingTop: 0, gap: 10 }}>
        {p.tidakHadir.map((x, i) => <View key={i} style={{ borderTopWidth: 1, borderColor: W.garis, paddingTop: 10, gap: 7 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <T berat={600} style={{ flex: 1 }}>{x.nama}</T>
            {x.status !== "H" && <Cap status={x.status} teks={LABEL_STATUS_SISWA[x.status]} />}
          </View>
          <T redup ukuran={14.5}>{x.keterangan || "Tanpa keterangan"}</T>
        </View>)}
      </Ruang>
    </>}
  </LayarBuku>;
}
