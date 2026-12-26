import { memo, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Cap, Lembar, Ruang } from "@/components/buku";
import { T, Tombol, W } from "@/components/ui";
import { LABEL_STATUS_SISWA, type PertemuanBuku, type ResponsBuku, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

const WARNA_SISWA: Record<StatusSiswa, { latar: string; teks: string }> = {
  H: { latar: W.utamaMuda, teks: W.utamaTua }, S: { latar: W.biruMuda, teks: W.biru },
  I: { latar: "#EEF2F0", teks: W.biru }, A: { latar: W.merahMuda, teks: W.merah },
};
const STATUS_LABEL: Record<StatusSiswa, string> = { H: "hadir", S: "sakit", I: "izin", A: "alpa" };

type DataSiswa = ResponsBuku["siswa"][number];

export const TabelSiswa = memo(function TabelSiswa({ siswa, pertemuan, onPertemuan }: {
  siswa: DataSiswa[]; pertemuan: PertemuanBuku[]; onPertemuan: (p: PertemuanBuku) => void;
}) {
  const [terpilih, setTerpilih] = useState<DataSiswa | null>(null);
  const gulir = useRef<ComponentRef<typeof ScrollView>>(null);
  const keTerbaru = () => {
    // Android dapat mengabaikan gulir sebelum ukuran tabel siap.
    setTimeout(() => gulir.current?.scrollToEnd({ animated: false }), 100);
  };
  return <>
      <View style={b.tabel}>
        <View style={b.kiri}>
          <View style={[b.barisTetap, b.kepala]}><T ukuran={14} tebal style={b.nomor}>No</T><T ukuran={14} tebal style={b.nama}>Nama siswa</T></View>
          {siswa.map((item, i) => <BarisTetap key={item.id} siswa={item} nomor={i + 1} onSiswa={setTerpilih} />)}
        </View>
        <ScrollView ref={gulir} horizontal style={{ flex: 1 }} onContentSizeChange={keTerbaru}>
          <View style={{ flexGrow: 1 }}>
            <View style={[b.tengahBaris, b.kepala]}>
              {pertemuan.map(p => <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Lihat pertemuan ke-${p.ke}`} onPress={() => onPertemuan(p)} style={b.sel}>
                <T ukuran={13} tebal style={{ color: W.utamaTua }}>{p.ke}</T>
              </Pressable>)}
              <View style={b.persen}><T ukuran={14} tebal>Hadir</T></View>
            </View>
            {siswa.map(item => <BarisTengah key={item.id} siswa={item} jumlah={pertemuan.length} onSiswa={setTerpilih} />)}
          </View>
        </ScrollView>
      </View>
      <Ruang><T redup ukuran={14.5}>Titik berarti hadir. Geser ke samping untuk pertemuan lain.</T></Ruang>
    <SheetSiswa siswa={terpilih} pertemuan={pertemuan} onTutup={() => setTerpilih(null)} />
  </>;
});

const BarisTengah = memo(function BarisTengah({ siswa, jumlah, onSiswa }: { siswa: DataSiswa; jumlah: number; onSiswa: (siswa: DataSiswa) => void }) {
  // Nama, status, dan persennya sudah dibacakan oleh kolom nama
  return (
    <Pressable accessible={false} importantForAccessibility="no-hide-descendants" onPress={() => onSiswa(siswa)} style={[b.tengahBaris, b.selGaris]}>
      {Array.from({ length: jumlah }, (_, index) => siswa.status[index]).map((status, index) => (
        <View key={index} style={b.sel}>
          {status === "H" ? (
            <View style={b.titikHadir} />
          ) : status ? (
            <View style={[b.statusKotak, { backgroundColor: status === "S" ? W.biru : status === "I" ? W.putih : W.merah, borderColor: status === "A" ? W.merah : W.biru }]}>
              <T ukuran={13} tebal style={{ color: status === "I" ? W.biru : W.putih }}>{status}</T>
            </View>
          ) : null}
        </View>
      ))}
      <BarisPersen siswa={siswa} />
    </Pressable>
  );
});

const BarisTetap = memo(function BarisTetap({
  siswa,
  nomor,
  onSiswa,
}: {
  siswa: DataSiswa;
  nomor: number;
  onSiswa: (siswa: DataSiswa) => void;
}) {
  const tidakHadir = siswa.status.flatMap((status, index) => (status && status !== "H" ? [`${STATUS_LABEL[status]} pertemuan ${index + 1}`] : []));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nomor}. ${siswa.nama}, ${siswa.persen == null ? "persen belum tersedia" : `hadir ${siswa.persen}%`}${tidakHadir.length ? `, ${tidakHadir.join(", ")}` : ""}`}
      onPress={() => onSiswa(siswa)}
      style={b.barisTetap}
    >
      <T ukuran={13} redup style={b.nomor}>{nomor}</T>
      <T ukuran={14} tebal numberOfLines={2} style={b.nama}>{siswa.nama}</T>
    </Pressable>
  );
});

function BarisPersen({ siswa }: { siswa: DataSiswa }) {
  return (
    <View style={b.persen}>
      <T
        ukuran={13}
        tebal
        style={{ color: siswa.persen != null && siswa.persen < 85 ? W.merah : W.teks }}
      >
        {siswa.persen == null ? "-" : `${siswa.persen}%`}
      </T>
    </View>
  );
}

function SheetSiswa({
  siswa,
  pertemuan,
  onTutup,
}: {
  siswa: DataSiswa | null;
  pertemuan: PertemuanBuku[];
  onTutup: () => void;
}) {
  if (!siswa) return null;

  const rekap = siswa.status.reduce(
    (hasil, status) => {
      if (status) hasil[status] += 1;
      return hasil;
    },
    { H: 0, S: 0, I: 0, A: 0 } as Record<StatusSiswa, number>,
  );

  const tidakHadir = siswa.status.flatMap((status, index) => {
    if (!status || status === "H") return [];
    const p = pertemuan[index];
    return [{
      pertemuan: p,
      status,
      keterangan: siswa.keterangan?.[String(index + 1)] ?? null,
    }];
  });

  return (
    <Lembar buka judul={siswa.nama} onTutup={onTutup}>
          <T redup>NIS: {siswa.nis ?? "Belum ada"}</T>
          <View style={b.rekap}>
            {(["H", "S", "I", "A"] as const).map(status => (
              <View key={status} style={[b.rekapItem, { backgroundColor: WARNA_SISWA[status].latar }]}>
                <T ukuran={18} tebal style={{ color: WARNA_SISWA[status].teks }}>{rekap[status]}</T>
                <T ukuran={13} style={{ color: WARNA_SISWA[status].teks }}>{STATUS_LABEL[status]}</T>
              </View>
            ))}
          </View>
          <T tebal>{siswa.persen == null ? "Persen belum tersedia" : `Kehadiran ${siswa.persen}%`}</T>
          <T ukuran={15} tebal>Tidak hadir</T>
          {tidakHadir.length ? tidakHadir.map(item => (
            <View key={item.pertemuan.id} style={b.tidakHadir}>
              <View style={{ flex: 1 }}>
                <T tebal>Pertemuan ke-{item.pertemuan.ke}</T>
                <T ukuran={13} redup>{formatTanggal(item.pertemuan.tanggal)}, jam {teksJam(item.pertemuan.jamMulai, item.pertemuan.jamSelesai)}</T>
                {!!item.keterangan && <T ukuran={13}>Keterangan: {item.keterangan}</T>}
              </View>
              <Cap status={item.status} teks={LABEL_STATUS_SISWA[item.status]} />
            </View>
          )) : <T redup>Belum ada ketidakhadiran.</T>}
          <Tombol jenis="garis" judul="Tutup" onPress={onTutup} />
    </Lembar>
  );
}

const b = StyleSheet.create({
  tabel: { marginTop: 14, flexDirection: "row", alignItems: "flex-start", borderBottomWidth: 1, borderColor: "#7F9A8F" },
  kiri: { width: 158, borderRightWidth: 1, borderColor: "#7F9A8F" },
  kepala: { height: 46, borderBottomWidth: 1, borderBottomColor: "#7F9A8F", backgroundColor: "#EEF2F0" },
  barisTetap: { height: 46, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: W.garis },
  nomor: { width: 32, textAlign: "center" },
  nama: { flex: 1, paddingHorizontal: 6 },
  persen: { width: 54, alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderColor: W.garis },
  selGaris: { borderBottomWidth: 1, borderBottomColor: W.garis },
  titikHadir: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#94A3B8" },
  tengahBaris: { height: 46, flexDirection: "row" },
  sel: { width: 44, alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderColor: W.garis },
  statusKotak: { width: 28, height: 28, alignSelf: "center", borderRadius: 4, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  rekap: { flexDirection: "row", gap: 6 },
  rekapItem: { flex: 1, minHeight: 60, borderRadius: 5, alignItems: "center", justifyContent: "center", gap: 2 },
  tidakHadir: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: W.garis, paddingVertical: 8 },
});
