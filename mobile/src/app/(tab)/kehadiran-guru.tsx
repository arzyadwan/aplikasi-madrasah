import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { FotoAman } from "@/components/foto-aman";
import { TombolTanggal, useTanggalTab } from "@/components/ganti-tanggal";
import { Ket } from "@/components/jam";
import { Judul, Kartu, Layar, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, HeroSub, KartuDaftar, Kerangka, LatarStatus } from "@/components/v2";
import { useMuat, useSegarkan } from "@/lib/muat";
import { inisialNama } from "@/lib/nama";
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
    <Layar segarkan={muat} memuat={memuat}>
      <HeroSub tanpaKembali judul={data ? `${sudah.length} dari ${guru.length} sudah absen` : "Kehadiran guru"} sub={formatTanggal(tanggal).replace(/ \d{4}$/, "")}
        kanan={<TombolTanggal tanggal={tanggal} terbuka={terbuka} onPress={() => setTerbuka(!terbuka)} />}>
        {guru.length > 0 && <View style={s.progres} importantForAccessibility="no-hide-descendants"><View style={{ width: `${100 * sudah.length / guru.length}%`, height: 8, backgroundColor: W.emas }} /></View>}
      </HeroSub>
      {terbuka && <NavTanggal tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={t => { setTanggal(t); setSemua(false); }} />}
      {memuat && !data && <Kerangka baris={5} />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
      {data && !guru.length && <Kartu><T redup>Belum ada data guru.</T></Kartu>}

      <Kelompok judul={lampau ? "Tidak absen" : "Sudah jam mengajar, belum absen"} guru={terlambat} />
      <Kelompok judul="Tidak masuk atau dinas luar" guru={berhalangan} />
      {!lampau && pengguna.peran === "KEPALA" && berhalangan.some(g => g.jadwal > 0) &&
        <Tombol jenis="garis" judul="Lihat kelas yang perlu pengganti" onPress={() => router.push("/pengganti")} />}
      <Kelompok judul="Belum jamnya" guru={nanti} />
      <Kelompok judul="Hadir" guru={hadirTampil} />
      {hadirTampil.length < hadir.length && <Tombol jenis="garis" judul={`Lihat ${hadir.length - hadirTampil.length} guru lainnya`} onPress={() => setSemua(true)} />}
      <Kelompok judul="Tidak ada jadwal" guru={kosong} />
    </Layar>
    <LatarStatus />
  </View>;
}

function Kelompok({ judul, guru }: { judul: string; guru: ItemKehadiranGuru[] }) {
  if (!guru.length) return null;
  return <View style={{ gap: 8, marginTop: 8 }}>
    <Judul kecil>{judul}</Judul>
    <KartuDaftar>{guru.map((g, i) => <BarisGuru key={g.id} g={g} akhir={i === guru.length - 1} />)}</KartuDaftar>
  </View>;
}

function BarisGuru({ g, akhir }: { g: ItemKehadiranGuru; akhir: boolean }) {
  const { zona } = useSaya();
  const a = g.absen;
  const nama = g.nama.split(",")[0];
  const jadwal = g.jadwal ? `${g.jadwal} pelajaran${g.mulaiMengajar ? `, mulai ${jamTitik(g.mulaiMengajar)}` : ""}` : "Tidak mengajar";
  const sub = !a ? jadwal : a.status !== "HADIR" ? `${a.keterangan ?? "Tanpa keterangan"}. ${jadwal}`
    : `${jamTitik(jamDiZona(zona, a.waktuMasuk))}, ${a.dalamRadius === false && a.jarakMeter != null ? `${a.jarakMeter} meter dari titik absen` : a.dalamRadius ? "di area madrasah" : "lokasi tidak tercatat"}`;
  const ket = !a ? g.sudahMulai ? ["merah", "Belum"] as const : ["abu", g.jadwal ? "Nanti" : "Libur"] as const
    : a.status === "IZIN" ? ["I", "Izin"] as const : a.status === "SAKIT" ? ["S", "Sakit"] as const : a.status === "DINAS" || a.status === "CUTI" ? ["abu", LABEL_STATUS_GURU[a.status]] as const
    : a.dalamRadius === false ? ["emas", "Cek lokasi"] as const : ["ok", "Hadir"] as const;
  const peta = a?.dalamRadius === false && a.lat != null && a.lng != null ? `https://www.google.com/maps?q=${a.lat},${a.lng}` : null;
  return <BarisDaftar akhir={akhir} judul={nama} sub={sub} label={`${nama}, ${ket[1]}. ${sub}${peta ? ". Ketuk untuk membuka peta" : ""}`}
    onPress={peta ? () => { void Linking.openURL(peta); } : undefined}
    kiri={a?.adaFoto ? <FotoAman absenId={a.id} label={`Foto ${nama}`} style={s.foto} />
      : <View style={[s.foto, s.inisial]}><T berat={700} ukuran={14} style={{ color: W.utama }}>{inisialNama(g.nama)}</T></View>}
    kanan={<View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Ket jenis={ket[0]} teks={ket[1]} />{peta && <Ionicons name="chevron-forward" size={18} color={W.redup} />}</View>} />;
}

const s = StyleSheet.create({
  progres: { height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: "#1B7258" },
  foto: { width: 42, height: 42, borderRadius: 21 },
  inisial: { backgroundColor: W.utamaMuda, alignItems: "center", justifyContent: "center" },
});
