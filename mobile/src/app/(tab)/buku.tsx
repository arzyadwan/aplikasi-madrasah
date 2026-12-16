import { memo, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Hero, Kerangka, Segmen } from "@/components/v2";
import { Ket, WARNA_SISWA } from "@/components/jam";
import {
  Kartu,
  Layar,
  Pesan,
  T,
  Tombol,
  W,
} from "@/components/ui";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { LABEL_STATUS_SISWA, type PertemuanBuku, type PilihanBuku, type ResponsBuku, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

const STATUS_LABEL: Record<StatusSiswa, string> = {
  H: "hadir",
  S: "sakit",
  I: "izin",
  A: "alpa",
};

const STATUS_SINGKAT: Record<Exclude<StatusSiswa, "H">, string> = {
  S: "S",
  I: "I",
  A: "A",
};

type DataSiswa = ResponsBuku["siswa"][number];

function labelPilihan(pilihan: PilihanBuku[], item: PilihanBuku) {
  const jumlahMapel = pilihan.filter(p => p.kelasId === item.kelasId).length;
  return jumlahMapel > 1 ? `${item.kelas}, ${singkatMapel(item.mapel)}` : item.kelas;
}

function garisGanda() {
  return (
    <View style={b.garisGanda} importantForAccessibility="no-hide-descendants">
      <View style={b.garis} />
      <View style={b.garis} />
    </View>
  );
}

const BarisTengah = memo(function BarisTengah({ siswa, onSiswa }: { siswa: DataSiswa; onSiswa: (siswa: DataSiswa) => void }) {
  // Nama, status, dan persennya sudah dibacakan oleh kolom nama
  return (
    <Pressable accessible={false} importantForAccessibility="no-hide-descendants" onPress={() => onSiswa(siswa)} style={[b.tengahBaris, b.selGaris]}>
      {siswa.status.map((status, index) => (
        <View key={index} style={[b.sel, index === siswa.status.length - 1 && b.selTerakhir]}>
          {status === "H" ? (
            <View style={b.titikHadir} />
          ) : status ? (
            <View style={[b.statusKotak, { backgroundColor: WARNA_SISWA[status].kuat }]}>
              <T ukuran={13} tebal style={{ color: W.putih }}>{STATUS_SINGKAT[status]}</T>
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
  const tidakHadir = siswa.status.flatMap((status, index) => (status && status !== "H" ? [`${STATUS_LABEL[status]} tatap muka ${index + 1}`] : []));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nomor}. ${siswa.nama}, ${siswa.persen == null ? "persen belum tersedia" : `hadir ${siswa.persen}%`}${tidakHadir.length ? `, ${tidakHadir.join(", ")}` : ""}`}
      onPress={onPress}
      style={b.barisTetap}
    >
      <View style={b.nomor}>
        <T ukuran={13} redup>
          {nomor}
        </T>
      </View>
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

function SheetPertemuan({
  pertemuan,
  onTutup,
}: {
  pertemuan: PertemuanBuku | null;
  onTutup: () => void;
}) {
  return (
    <Modal visible={!!pertemuan} transparent animationType="slide" onRequestClose={onTutup}>
      <Pressable accessibilityLabel="Tutup rincian tatap muka" style={b.lapisan} onPress={onTutup} />
      {pertemuan && (
        <View style={b.sheet}>
          <View style={b.pegangan} />
          <ScrollView contentContainerStyle={b.sheetIsi}>
            <T ukuran={20} tebal>
              Tatap muka ke-{pertemuan.ke}
            </T>
            <T redup>{formatTanggal(pertemuan.tanggal)}</T>
            <T tebal>Jam {teksJam(pertemuan.jamMulai, pertemuan.jamSelesai)}</T>
            <View style={b.detail}>
              <T ukuran={13} redup>Materi</T>
              <T tebal>{pertemuan.materi || "Belum diisi"}</T>
              {!!pertemuan.kd && <T ukuran={13}>KD: {pertemuan.kd}</T>}
              {!!pertemuan.catatan && <T ukuran={13}>Catatan: {pertemuan.catatan}</T>}
              <T ukuran={13}>Guru: {pertemuan.namaGuru.split(",")[0]}</T>
              {pertemuan.pengganti && <View style={{ alignSelf: "flex-start" }}><Ket jenis="emas" teks="Guru pengganti" /></View>}
            </View>
            <View style={{ alignSelf: "flex-start" }}><Ket jenis={pertemuan.diperiksa ? "ok" : "abu"} teks={pertemuan.diperiksa ? "Sudah diperiksa" : "Belum diperiksa"} /></View>
            {!!pertemuan.catatanKepala && <Pesan jenis="info" teks={`Catatan kepala: ${pertemuan.catatanKepala}`} />}
            <Tombol jenis="garis" judul="Tutup" onPress={onTutup} />
          </ScrollView>
        </View>
      )}
    </Modal>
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
                <T tebal>Tatap muka ke-{item.pertemuan.ke}</T>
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

export default function BukuAbsen() {
  const [kelasId, setKelasId] = useState("");
  const [mapelId, setMapelId] = useState("");
  const [pertemuanTerpilih, setPertemuanTerpilih] = useState<PertemuanBuku | null>(null);
  const gulir = useRef<ComponentRef<typeof ScrollView>>(null); 
  // Tatap muka terbaru terlihat lebih dulu. Di Android gulirnya diabaikan bila isi belum selesai ditata, jadi tunggu sebentar.
  const keTerbaru = () => { setTimeout(() => gulir.current?.scrollToEnd({ animated: false }), 100); };
  const [siswaTerpilih, setSiswaTerpilih] = useState<DataSiswa | null>(null);
  const path = `/api/m/buku?kelas=${encodeURIComponent(kelasId)}&mapel=${encodeURIComponent(mapelId)}`;
  const { data, galat, memuat, muat } = useMuat<ResponsBuku>(path);

  useSegarkan(muat);

  const pilihan = data?.pilihan ?? [];
  const aktif = data?.aktif ?? pilihan.find(p => p.kelasId === kelasId && p.mapelId === mapelId) ?? pilihan[0] ?? null;
  const pilihanKelas = useMemo(
    () => pilihan.map(p => ({ kunci: `${p.kelasId}|${p.mapelId}`, label: labelPilihan(pilihan, p) })),
    [pilihan],
  );
  const nilaiPilihan = aktif ? `${aktif.kelasId}|${aktif.mapelId}` : "";
  const siswa = data?.siswa ?? [];
  const pertemuan = data?.pertemuan ?? [];

  useEffect(() => {
    if (!aktif || kelasId || mapelId) return;
    setKelasId(aktif.kelasId);
    setMapelId(aktif.mapelId);
  }, [aktif, kelasId, mapelId]);

  const ubahPilihan = (nilai: string) => {
    const [kelas, mapel] = nilai.split("|");
    setKelasId(kelas);
    setMapelId(mapel);
  };

  const headerTengah = (
    <View style={b.tengahBaris}>
      {pertemuan.map((p, index) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`Lihat rincian tatap muka ke-${p.ke}`}
          onPress={() => setPertemuanTerpilih(p)}
          style={[b.sel, index === pertemuan.length - 1 && b.selTerakhir]}
        >
          <T ukuran={13} tebal>{p.ke}</T>
        </Pressable>
      ))}
    </View>
  );

  return (
    <>
      <Layar segarkan={muat} memuat={memuat}>
        <Hero style={b.hero}>
          <T accessibilityRole="header" berat={800} ukuran={24} style={{ color: W.putih, letterSpacing: -0.3 }}>Buku absen</T>
          <T ukuran={14} style={{ color: "#D3EBE0" }}>
            {data && aktif ? `${singkatMapel(aktif.mapel)}, semester ${data.semester}, tahun ${data.tahunAjaran}` : "Daftar hadir siswa per tatap muka"}
          </T>
          {!!pilihanKelas.length && pilihanKelas.length <= 3 && (
            <Segmen pilihan={pilihanKelas} nilai={nilaiPilihan} onUbah={ubahPilihan} />
          )}
          {!!pilihanKelas.length && pilihanKelas.length > 3 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={b.pilihanBanyak}>
              {pilihanKelas.map(p => {
                const terpilih = p.kunci === nilaiPilihan;
                return (
                  <Pressable
                    key={p.kunci}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: terpilih }}
                    accessibilityLabel={p.label}
                    onPress={() => ubahPilihan(p.kunci)}
                    style={[b.pil, terpilih && b.pilAktif]}
                  >
                    <T ukuran={13} tebal berat={terpilih ? 700 : 600} style={{ color: terpilih ? W.utama : W.putih }}>{p.label}</T>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </Hero>

        {galat && (
          <>
            <Pesan jenis="galat" teks={galat} />
            <Tombol jenis="garis" judul="Coba lagi" onPress={muat} />
          </>
        )}

        {!data && memuat && <Kerangka baris={5} />}
        {data && !pilihan.length && <Pesan jenis="info" teks="Anda belum punya jadwal mengajar." />}

        {data && aktif && (
          <>
            <View style={b.info}>
              <T tebal ukuran={14}>{pertemuan.length} tatap muka</T>
              <T redup ukuran={13}>Titik berarti hadir</T>
            </View>

            {pertemuan.length > 0 && <T redup ukuran={13}>Ketuk nomor untuk materi, nama untuk rekap siswa.</T>}
            {!pertemuan.length && <Pesan jenis="info" teks="Belum ada tatap muka semester ini. Isi absen dari Hari ini." />}

            <Kartu style={b.tabel}>
              <View style={b.tabelIsi}>
                <View style={b.kiri}>
                  <View style={b.headerTetap}>
                    <View style={b.nomor}><T ukuran={13} tebal>No</T></View>
                    <View style={b.nama}><T ukuran={13} tebal>Nama siswa</T></View>
                  </View>
                  {garisGanda()}
                  {siswa.map((item, index) => (
                    <BarisTetap
                      key={item.id}
                      siswa={item}
                      nomor={index + 1}
                      onPress={() => setSiswaTerpilih(item)}
                    />
                  ))}
                </View>

                <ScrollView ref={gulir} horizontal style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsHorizontalScrollIndicator={false}
                  onContentSizeChange={keTerbaru} onLayout={keTerbaru}>
                  <View style={{ flexGrow: 1 }}>
                    {headerTengah}
                    {garisGanda()}
                    {siswa.map(item => (
                      <BarisTengah
                        key={item.id}
                        siswa={item}
                        onSiswa={setSiswaTerpilih}
                      />
                    ))}
                  </View>
                </ScrollView>

                <View style={b.kanan}>
                  <View style={b.headerPersen}><T ukuran={13} tebal>%</T></View>
                  {garisGanda()}
                  {siswa.map(item => <BarisPersen key={item.id} siswa={item} />)}
                </View>
              </View>
            </Kartu>
          </>
        )}
      </Layar>

      <SheetPertemuan pertemuan={pertemuanTerpilih} onTutup={() => setPertemuanTerpilih(null)} />
      <SheetSiswa siswa={siswaTerpilih} pertemuan={pertemuan} onTutup={() => setSiswaTerpilih(null)} />
    </>
  );
}

const b = StyleSheet.create({
  hero: {
    marginHorizontal: -16,
    marginTop: -16,
    paddingTop: 10,
    paddingBottom: 18,
    gap: 8,
  },
  pilihanBanyak: {
    gap: 6,
    paddingVertical: 2,
  },
  pil: {
    minHeight: 42,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#4C8F7A",
    backgroundColor: "#1B7258",
    alignItems: "center",
    justifyContent: "center",
  },
  pilAktif: {
    backgroundColor: W.putih,
    borderColor: W.putih,
  },
  info: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 2,
    marginBottom: -8,
  },
  tabel: {
    padding: 0,
    overflow: "hidden",
  },
  tabelIsi: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  kiri: {
    width: 150,
    backgroundColor: W.putih,
    zIndex: 2,
  },
  kanan: {
    width: 46,
    backgroundColor: W.putih,
    zIndex: 2,
  },
  headerTetap: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
  },
  headerPersen: {
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  nomor: {
    width: 28,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  nama: {
    width: 122,
    height: 46,
    justifyContent: "center",
    paddingHorizontal: 6,
    borderRightWidth: 3,
    borderRightColor: "#8FA89D",
  },
  persen: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: W.garis,
    borderLeftWidth: 3,
    borderLeftColor: "#8FA89D",
  },
  garisGanda: {
    height: 5,
    justifyContent: "space-between",
  },
  garis: {
    height: 1,
    backgroundColor: "#8FA89D",
  },
  selGaris: { borderBottomWidth: 1, borderBottomColor: W.garis },
  titikHadir: { width: 7, height: 7, borderRadius: 4, backgroundColor: W.hadir },
  tengahBaris: {
    minHeight: 46,
    height: 46,
    flexDirection: "row",
  },
  sel: {
    width: 32,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  selTerakhir: {
    backgroundColor: "#FFF1CC",
  },
  statusKotak: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  barisTetap: {
    width: 150,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: W.garis,
  },
  lapisan: {
    flex: 1,
    backgroundColor: "rgba(18,33,28,0.42)",
  },
  sheet: {
    maxHeight: "82%",
    backgroundColor: W.putih,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
  },
  pegangan: {
    alignSelf: "center",
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#C7D4CE",
    marginBottom: 14,
  },
  sheetIsi: {
    gap: 12,
    paddingBottom: 24,
  },
  detail: {
    gap: 6,
    backgroundColor: W.latar,
    borderRadius: 14,
    padding: 14,
  },
  rekap: {
    flexDirection: "row",
    gap: 6,
  },
  rekapItem: {
    flex: 1,
    minHeight: 64,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  tidakHadir: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: W.garis,
    paddingVertical: 8,
  },
});
