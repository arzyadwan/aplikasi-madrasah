import { memo, useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ket, WARNA_SISWA } from "@/components/jam";
import { Kartu, Layar, T, Tombol, W } from "@/components/ui";
import { HeroSub } from "@/components/v2";
import { LABEL_STATUS_SISWA, type PertemuanBuku, type ResponsBuku, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

const STATUS_LABEL: Record<StatusSiswa, string> = { H: "hadir", S: "sakit", I: "izin", A: "alpa" };

type DataSiswa = ResponsBuku["siswa"][number];

/** Kehadiran tiap siswa per pertemuan, seperti buku absen kertas. */
export function TabelSiswa({ konteks, siswa, pertemuan, onKembali, onPertemuan }: {
  konteks: string; siswa: DataSiswa[]; pertemuan: PertemuanBuku[]; onKembali: () => void; onPertemuan: (p: PertemuanBuku) => void;
}) {
  const [terpilih, setTerpilih] = useState<DataSiswa | null>(null);
  const gulir = useRef<ComponentRef<typeof ScrollView>>(null);
  // Pertemuan terbaru terlihat lebih dulu. Di Android gulirnya diabaikan bila isi belum selesai ditata, jadi tunggu sebentar.
  const keTerbaru = () => { setTimeout(() => gulir.current?.scrollToEnd({ animated: false }), 100); };

  return <>
    <Layar penuh>
      <HeroSub terang judul="Tabel siswa" sub={konteks} onKembali={onKembali} />
      <T redup ukuran={13}>Ketuk nama untuk rekap siswa, nomor untuk isi pertemuan. Titik berarti hadir.</T>
      <Kartu style={b.tabel}>
        <View style={b.kiri}>
          <View style={b.kepalaNama}><T ukuran={13} tebal>Nama siswa</T></View>
          {siswa.map((item, i) => <BarisTetap key={item.id} siswa={item} nomor={i + 1} onPress={() => setTerpilih(item)} />)}
        </View>
        <ScrollView ref={gulir} horizontal style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsHorizontalScrollIndicator={false} onContentSizeChange={keTerbaru}>
          <View style={{ flexGrow: 1 }}>
            <View style={[b.tengahBaris, b.kepala]}>
              {pertemuan.map(p => <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Lihat pertemuan ke-${p.ke}`} onPress={() => onPertemuan(p)} style={b.sel}>
                <T ukuran={13} tebal style={{ color: W.utamaTua }}>{p.ke}</T>
              </Pressable>)}
            </View>
            {siswa.map(item => <BarisTengah key={item.id} siswa={item} onSiswa={setTerpilih} />)}
          </View>
        </ScrollView>
        <View style={b.kanan}>
          <View style={[b.kepalaPersen, b.kepala]}><T ukuran={13} tebal>%</T></View>
          {siswa.map(item => <BarisPersen key={item.id} siswa={item} />)}
        </View>
      </Kartu>
    </Layar>
    <SheetSiswa siswa={terpilih} pertemuan={pertemuan} onTutup={() => setTerpilih(null)} />
  </>;
}

const BarisTengah = memo(function BarisTengah({ siswa, onSiswa }: { siswa: DataSiswa; onSiswa: (siswa: DataSiswa) => void }) {
  // Nama, status, dan persennya sudah dibacakan oleh kolom nama
  return (
    <Pressable accessible={false} importantForAccessibility="no-hide-descendants" onPress={() => onSiswa(siswa)} style={[b.tengahBaris, b.selGaris]}>
      {siswa.status.map((status, index) => (
        <View key={index} style={b.sel}>
          {status === "H" ? (
            <View style={b.titikHadir} />
          ) : status ? (
            <View style={[b.statusKotak, { backgroundColor: WARNA_SISWA[status].kuat }]}>
              <T ukuran={13} tebal style={{ color: W.putih }}>{status}</T>
            </View>
          ) : null}
        </View>
      ))}
    </Pressable>
  );
});

function BarisTetap({
  siswa,
  nomor,
  onPress,
}: {
  siswa: DataSiswa;
  nomor: number;
  onPress: () => void;
}) {
  const tidakHadir = siswa.status.flatMap((status, index) => (status && status !== "H" ? [`${STATUS_LABEL[status]} pertemuan ${index + 1}`] : []));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nomor}. ${siswa.nama}, ${siswa.persen == null ? "persen belum tersedia" : `hadir ${siswa.persen}%`}${tidakHadir.length ? `, ${tidakHadir.join(", ")}` : ""}`}
      onPress={onPress}
      style={b.barisTetap}
    >
      <View style={b.nama}>
        <T ukuran={13} tebal numberOfLines={2}>
          {siswa.nama}
        </T>
      </View>
    </Pressable>
  );
}

function BarisPersen({ siswa }: { siswa: DataSiswa }) {
  return (
    <View style={b.persen}>
      <T
        ukuran={13}
        tebal
        style={{ color: siswa.persen != null && siswa.persen < 85 ? W.merah : W.teks }}
      >
        {siswa.persen == null ? "–" : siswa.persen}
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
      keterangan: siswa.keterangan[String(index + 1)] ?? null,
    }];
  });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onTutup}>
      <Pressable accessibilityLabel="Tutup rincian siswa" style={b.lapisan} onPress={onTutup} />
      <View style={b.sheet}>
        <View style={b.pegangan} />
        <ScrollView contentContainerStyle={b.sheetIsi}>
          <T ukuran={20} tebal>{siswa.nama}</T>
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
              <Ket jenis={item.status} teks={LABEL_STATUS_SISWA[item.status]} />
            </View>
          )) : <T redup>Belum ada ketidakhadiran.</T>}
          <Tombol jenis="garis" judul="Tutup" onPress={onTutup} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const b = StyleSheet.create({
  tabel: { padding: 0, gap: 0, overflow: "hidden", flexDirection: "row", alignItems: "flex-start" },
  kiri: { width: 134, borderRightWidth: 1, borderColor: W.utama },
  kanan: { width: 46, borderLeftWidth: 1, borderColor: W.utama },
  kepala: { borderBottomWidth: 1, borderColor: W.garis },
  kepalaNama: { height: 46, justifyContent: "center", paddingHorizontal: 10, borderBottomWidth: 1, borderColor: W.garis },
  kepalaPersen: { height: 46, alignItems: "center", justifyContent: "center" },
  barisTetap: { height: 46, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: W.garis },
  nama: { paddingHorizontal: 10 },
  persen: { height: 46, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderBottomColor: W.garis },
  selGaris: { borderBottomWidth: 1, borderBottomColor: W.garis },
  titikHadir: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#94A3B8" },
  tengahBaris: { height: 46, flexDirection: "row" },
  sel: { width: 34, height: 46, alignItems: "center", justifyContent: "center" },
  statusKotak: { width: 24, height: 26, borderRadius: 5, alignItems: "center", justifyContent: "center" },
  lapisan: { flex: 1, backgroundColor: "#0006" },
  sheet: { maxHeight: "82%", backgroundColor: W.putih, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16 },
  pegangan: { alignSelf: "center", width: 38, height: 4, borderRadius: 2, backgroundColor: W.garis, marginBottom: 14 },
  sheetIsi: { gap: 12, paddingBottom: 24 },
  rekap: { flexDirection: "row", gap: 6 },
  rekapItem: { flex: 1, minHeight: 64, borderRadius: 10, alignItems: "center", justifyContent: "center", gap: 2 },
  tidakHadir: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: W.garis, paddingVertical: 8 },
});
