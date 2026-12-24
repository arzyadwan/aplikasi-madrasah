import { router } from "expo-router";
import { useState, type PropsWithChildren } from "react";
import { Linking, View } from "react-native";
import { Daftar, GeserTanggal, Habis, JudulBagian, Kepala, LayarBuku, Lembar, Lingkar, Lis, Ruang, type IsiTanda } from "@/components/buku";
import { FotoAman } from "@/components/foto-aman";
import { useTanggalTab } from "@/components/ganti-tanggal";
import { Pesan, T, Tombol, W } from "@/components/ui";
import { Kerangka } from "@/components/v2";
import { useMuat, useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type ItemKehadiranGuru } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik } from "@/lib/waktu";

const RINGKAS = 5;
type KelompokPegawai = "terlambat" | "luar" | "berhalangan" | "nanti" | "hadir" | "kosong";

export default function KehadiranGuru() {
  const { pengguna } = useSaya();
  const { tanggal, setTanggal, hariIni } = useTanggalTab();
  const [tanggalLengkap, setTanggalLengkap] = useState<string>();
  const { data, galat, memuat, muat } = useMuat<{ guru: ItemKehadiranGuru[] }>(`/api/m/kehadiran-guru?tanggal=${tanggal}`);
  useSegarkan(muat);

  const guru = data?.guru ?? [];
  const lampau = tanggal < hariIni;
  const belum = guru.filter(g => !g.absen && g.jadwal > 0);
  const terlambat = belum.filter(g => lampau || g.sudahMulai);
  const nanti = belum.filter(g => !lampau && !g.sudahMulai);
  const berhalangan = guru.filter(g => g.absen && g.absen.status !== "HADIR");
  const luar = guru.filter(g => g.absen?.status === "HADIR" && g.absen.dalamRadius === false);
  const hadir = guru.filter(g => g.absen?.status === "HADIR" && g.absen.dalamRadius !== false);
  const kosong = guru.filter(g => !g.absen && !g.jadwal);
  const hadirTampil = tanggalLengkap === tanggal ? hadir : hadir.slice(0, RINGKAS);
  const perluPengganti = tanggal === hariIni && pengguna.peran === "KEPALA" &&
    (terlambat.length > 0 || berhalangan.some(g => g.jadwal > 0));

  return <LayarBuku segarkan={muat} memuat={memuat} kepala={
    <Kepala judul="Pegawai" sub={formatTanggal(tanggal).replace(/ \d{4}$/, "")} akar={!pengguna.mengajar}
      kanan={<GeserTanggal tanggal={tanggal} maks={hariIni} onUbah={t => {
        setTanggal(t);
        setTanggalLengkap(undefined);
      }} />} />
  }>
    {memuat && !data && <Ruang><Kerangka baris={5} /></Ruang>}
    {galat && <Ruang><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></Ruang>}
    {data && !guru.length && <Habis ikon="people-outline" judul="Belum ada data pegawai" />}
    <Kelompok judul={lampau ? "Tidak absen" : "Belum datang"} guru={terlambat} jenis="terlambat" lampau={lampau} />
    <Kelompok judul="Absen dari luar madrasah" guru={luar} jenis="luar" />
    <Kelompok judul="Tidak masuk" guru={berhalangan} jenis="berhalangan" />
    {perluPengganti && <Ruang><Tombol jenis="garis" judul="Lihat kelas yang perlu digantikan" onPress={() => router.navigate("/pengganti")} /></Ruang>}
    <Kelompok judul="Belum jamnya" guru={nanti} jenis="nanti" />
    <Kelompok judul={lampau ? "Datang" : "Sudah datang"} guru={hadirTampil} jenis="hadir" jumlah={hadir.length}>
      {hadirTampil.length < hadir.length && <View style={{ alignItems: "center" }}>
        <Tombol jenis="teks" judul={`Lihat ${hadir.length - hadirTampil.length} pegawai lainnya`} onPress={() => setTanggalLengkap(tanggal)} />
      </View>}
    </Kelompok>
    <Kelompok judul="Tidak ada jadwal" guru={kosong} jenis="kosong" />
  </LayarBuku>;
}

function Kelompok({ judul, guru, jenis, lampau = false, jumlah = guru.length, children }: PropsWithChildren<{
  judul: string; guru: ItemKehadiranGuru[]; jenis: KelompokPegawai; lampau?: boolean; jumlah?: number;
}>) {
  if (!guru.length) return null;
  return <View>
    <JudulBagian kanan={jumlah}>{judul}</JudulBagian>
    <Daftar>{guru.map(g => <BarisGuru key={g.id} g={g} jenis={jenis} lampau={lampau} />)}</Daftar>
    {children}
  </View>;
}

function teksJarak(meter: number) {
  const km = (meter / 1000).toFixed(1).replace(/\.0$/, "").replace(".", ",");
  return `${meter < 1000 ? `${meter} m` : `${km} km`} dari madrasah`;
}

function BarisGuru({ g, jenis, lampau }: { g: ItemKehadiranGuru; jenis: KelompokPegawai; lampau: boolean }) {
  const { zona } = useSaya();
  const [bukti, setBukti] = useState(false);
  const a = g.absen;
  const nama = g.nama.split(",")[0];
  const jam = a ? jamTitik(jamDiZona(zona, a.waktuMasuk)) : "";
  const mulai = jamTitik(g.mulaiMengajar ?? undefined);
  const tempat = a?.jarakMeter != null ? teksJarak(a.jarakMeter)
    : a?.dalamRadius === false ? "Di luar madrasah"
    : a?.dalamRadius === true ? "Di madrasah" : "";
  const keterangan = a ? [LABEL_STATUS_GURU[a.status], a.keterangan].filter(Boolean).join(", ") : "";
  const tanda: IsiTanda[] = [];
  switch (jenis) {
    case "terlambat":
      if (mulai) tanda.push({ teks: `${lampau ? "Jadwal mengajar mulai" : "Mengajar sejak"} ${mulai}`, nada: "perhatian" });
      break;
    case "luar":
      tanda.push({ teks: `Pukul ${jam}` }, { teks: tempat, nada: "perhatian" });
      break;
    case "berhalangan":
      tanda.push({ teks: keterangan });
      break;
    case "nanti":
      if (mulai) tanda.push({ teks: `Mengajar mulai ${mulai}` });
      break;
    case "hadir":
      tanda.push({ teks: `Pukul ${jam}` });
      break;
  }
  const peta = a?.dalamRadius === false && a.lat != null && a.lng != null
    ? `https://www.google.com/maps?q=${a.lat},${a.lng}` : null;

  return <>
    <Lis judul={nama} kiri={<Lingkar nama={nama} nada={jenis === "terlambat" ? "kuning" : jenis === "hadir" ? "hijau" : "abu"} />}
      tanda={tanda} onPress={a ? () => setBukti(true) : undefined}
      label={a ? [nama, ...tanda.map(t => t.teks), "Lihat bukti absen"].join(", ") : undefined} />
    {bukti && a && <Lembar buka onTutup={() => setBukti(false)}>
      {a.adaFoto && <FotoAman absenId={a.id} label={`Foto absen ${nama}`} style={{ width: "100%", height: 210, borderRadius: 18 }} />}
      <T accessibilityRole="header" berat={800} ukuran={21}>{nama}</T>
      <T>Absen pukul {jam}{!!tempat && <T berat={a.dalamRadius === false ? 700 : 400}
        style={a.dalamRadius === false ? { color: W.kuning } : undefined}>{`, ${tempat.toLowerCase()}`}</T>}</T>
      {a.status !== "HADIR" ? <T>{keterangan}</T> : !!a.keterangan && <T>{a.keterangan}</T>}
      {peta && <Tombol jenis="garis" judul="Lihat lokasi di peta" onPress={() => { void Linking.openURL(peta); }} />}
      <Tombol judul="Tutup" onPress={() => setBukti(false)} />
    </Lembar>}
  </>;
}
