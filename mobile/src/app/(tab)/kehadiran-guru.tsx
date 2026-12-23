import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Modal, ScrollView, StyleSheet, View } from "react-native";
import { FotoAman } from "@/components/foto-aman";
import { TombolTanggal, useTanggalTab } from "@/components/ganti-tanggal";
import { Judul, Kartu, Layar, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, HeroSub, KartuDaftar, Kerangka } from "@/components/v2";
import { useMuat, useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type ItemKehadiranGuru } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik } from "@/lib/waktu";

const RINGKAS = 4;

export default function KehadiranGuru() {
  const { pengguna } = useSaya();
  const { tanggal, setTanggal, hariIni, terbuka, setTerbuka } = useTanggalTab();
  const [semua, setSemua] = useState(false);
  const { data, galat, memuat, muat } = useMuat<{ guru: ItemKehadiranGuru[] }>(`/api/m/kehadiran-guru?tanggal=${tanggal}`);
  useSegarkan(muat);

  const guru = data?.guru ?? [];
  const lampau = tanggal < hariIni;
  const sudah = guru.filter(g => g.absen);
  const belum = guru.filter(g => !g.absen && g.jadwal > 0);
  const terlambat = belum.filter(g => lampau || g.sudahMulai);
  const berhalangan = sudah.filter(g => g.absen!.status !== "HADIR");
  const nanti = belum.filter(g => !terlambat.includes(g));
  const kosong = guru.filter(g => !g.absen && !g.jadwal);
  // Yang perlu dicek lokasinya selalu di atas, jadi tidak tersembunyi saat diringkas
  const hadir = sudah.filter(g => g.absen!.status === "HADIR").sort((a, b) => Number(b.absen!.dalamRadius === false) - Number(a.absen!.dalamRadius === false));
  const cekLokasi = hadir.filter(g => g.absen!.dalamRadius === false).length;
  const ringkas = Math.max(RINGKAS, cekLokasi);
  const hadirTampil = semua || hadir.length <= ringkas + 1 ? hadir : hadir.slice(0, ringkas);

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <Layar penuh segarkan={muat} memuat={memuat}>
      <HeroSub terang tanpaKembali={!pengguna.mengajar} judul="Kehadiran Pegawai" sub={`${pengguna.peran === "KEPALA" ? "Kepala Madrasah · " : ""}${formatTanggal(tanggal)}`}
        kanan={<TombolTanggal tanggal={tanggal} terbuka={terbuka} onPress={() => setTerbuka(!terbuka)} />} />
      {data && !!guru.length && <Kartu style={s.ringkasan}>{[
        { label: "Hadir", jumlah: hadir.length - cekLokasi, warna: W.utamaTua },
        { label: "Izin/Sakit", jumlah: berhalangan.filter(g => g.absen?.status === "IZIN" || g.absen?.status === "SAKIT").length, warna: W.kuning },
        { label: "Luar radius", jumlah: cekLokasi, warna: W.merah },
      ].map(({ label, jumlah, warna }, i) => <View key={label} style={[s.angka, i > 0 && { borderLeftWidth: 1 }]}>
        <T berat={800} ukuran={22} style={{ color: warna }}>{jumlah}</T><T redup ukuran={12}>{label}</T>
      </View>)}</Kartu>}
      {terbuka && <NavTanggal tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={t => { setTanggal(t); setSemua(false); }} />}
      {memuat && !data && <Kerangka baris={5} />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
      {data && !guru.length && <Kartu><T redup>Belum ada data guru.</T></Kartu>}

      <Kelompok guru={[...hadirTampil, ...berhalangan]} />
      {hadirTampil.length < hadir.length && <Tombol jenis="garis" judul={`Lihat ${hadir.length - hadirTampil.length} guru lainnya`} onPress={() => setSemua(true)} />}
      <Kelompok judul={lampau ? "Tidak absen" : "Sudah jam mengajar, belum absen"} guru={terlambat} />
      {!lampau && pengguna.peran === "KEPALA" && berhalangan.some(g => g.jadwal > 0) &&
        <Tombol jenis="garis" judul="Lihat kelas yang perlu pengganti" onPress={() => router.navigate("/pengganti")} />}
      <Kelompok judul="Belum jamnya" guru={nanti} />
      <Kelompok judul="Tidak ada jadwal" guru={kosong} />
    </Layar>
    <StatusBar style="dark" />
  </View>;
}

function Kelompok({ judul, guru }: { judul?: string; guru: ItemKehadiranGuru[] }) {
  if (!guru.length) return null;
  return <View style={{ gap: 8, marginTop: 8 }}>
    {!!judul && <Judul kecil>{judul}</Judul>}
    <KartuDaftar>{guru.map((g, i) => <BarisGuru key={g.id} g={g} akhir={i === guru.length - 1} />)}</KartuDaftar>
  </View>;
}

function BarisGuru({ g, akhir }: { g: ItemKehadiranGuru; akhir: boolean }) {
  const { zona } = useSaya();
  const { bottom } = useSafeAreaInsets();
  const [bukti, setBukti] = useState(false);
  const a = g.absen;
  const nama = g.nama.split(",")[0];
  const jadwal = g.jadwal ? `${g.jadwal} pelajaran${g.mulaiMengajar ? `, mulai ${jamTitik(g.mulaiMengajar)}` : ""}` : "Tidak mengajar";
  const jam = a ? jamTitik(jamDiZona(zona, a.waktuMasuk)) : "";
  const status = !a ? jadwal : a.status !== "HADIR" ? LABEL_STATUS_GURU[a.status]
    : a.dalamRadius === false ? "Luar radius" : a.dalamRadius ? "Dalam radius" : "Hadir";
  const sub = !a ? jadwal : a.status === "HADIR"
    ? `${status}${a.jarakMeter == null ? "" : ` (${a.jarakMeter} m)`} · ${jam}`
    : `${status}${a.keterangan ? ` · ${a.keterangan}` : ""}`;
  const warna = !a ? W.redup : a.dalamRadius === false || a.status !== "HADIR" ? W.kuning : W.utamaTua;
  const zonaWaktu = zona === "Asia/Makassar" ? "WITA" : zona === "Asia/Jayapura" ? "WIT" : "WIB";
  const peta = a?.dalamRadius === false && a.lat != null && a.lng != null ? `https://www.google.com/maps?q=${a.lat},${a.lng}` : null;
  return <><BarisDaftar akhir={akhir} judul={nama} sub={a ? `● ${sub}` : sub} subWarna={warna}
    label={`${nama}, ${sub}${a ? ". Lihat bukti kehadiran" : ""}`} onPress={a ? () => setBukti(true) : undefined}
    kanan={a ? <View style={s.aksi}><T tebal ukuran={12} style={{ color: W.utamaTua }}>Bukti</T><Ionicons name="arrow-forward" size={16} color={W.utamaTua} /></View> : undefined} />
    {bukti && a && <Modal visible transparent animationType="slide" onRequestClose={() => setBukti(false)} statusBarTranslucent>
      <StatusBar style="dark" />
      <View style={s.lapisan}>
        <View accessibilityViewIsModal style={[s.sheet, { paddingBottom: bottom + 12 }]}>
          <View style={s.gagang} />
          <ScrollView contentContainerStyle={{ gap: 12, padding: 16 }} keyboardShouldPersistTaps="handled">
            <T accessibilityRole="header" berat={800} ukuran={19}>Bukti Hadir · {nama}</T>
            {a.adaFoto && <FotoAman absenId={a.id} label={`Selfie ${nama}`} style={s.bukti} />}
            <View>
              <View style={s.detail}><T redup ukuran={13}>Status</T><T tebal ukuran={13} style={{ color: warna }}>
                {a.dalamRadius === false ? "Diterima dengan tanda (luar radius)" : status}
              </T></View>
              <View style={s.detail}><T redup ukuran={13}>Waktu</T><T>{jam} {zonaWaktu}</T></View>
              <View style={s.detail}><T redup ukuran={13}>Jarak</T><T>{a.jarakMeter == null ? "—" : `${a.jarakMeter} m dari titik pusat madrasah`}</T></View>
            </View>
            {!!a.keterangan && <Pesan jenis="info" teks={a.keterangan} />}
            {peta && <Tombol jenis="garis" judul="Buka lokasi di peta" onPress={() => { void Linking.openURL(peta); }} />}
            <Tombol judul="Tutup" onPress={() => setBukti(false)} />
          </ScrollView>
        </View>
      </View>
    </Modal>}
  </>;
}

const s = StyleSheet.create({
  ringkasan: { flexDirection: "row", paddingHorizontal: 6 },
  angka: { flex: 1, alignItems: "center", gap: 4, borderColor: W.garis },
  aksi: { flexDirection: "row", alignItems: "center", gap: 4 },
  lapisan: { flex: 1, justifyContent: "flex-end", backgroundColor: "#0006" },
  sheet: { maxHeight: "85%", backgroundColor: W.putih, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  gagang: { alignSelf: "center", marginTop: 8, height: 4, width: 38, borderRadius: 2, backgroundColor: W.garis },
  bukti: { height: 280, aspectRatio: 3 / 4, alignSelf: "center", borderRadius: 10 },
  detail: { minHeight: 47, borderBottomWidth: 1, borderColor: W.garis, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
});
