import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Fragment, useState } from "react";
import { Pressable, View } from "react-native";
import { useKini } from "@/components/beranda-guru";
import { Habis, JudulBagian, Kepala, LayarBuku, Ruang } from "@/components/buku";
import { BarisKartu, TombolKartu } from "@/components/kartu";
import { Masukan, Pesan, T, Tombol, W } from "@/components/ui";
import { Kerangka } from "@/components/v2";
import { istirahatPelajaran, teksIstirahat } from "@/lib/istirahat";
import { useMuat, useSegarkan } from "@/lib/muat";
import { tanpaGelar } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type JadwalUmum, type ResponsPengganti } from "@/lib/tipe";
import { keadaanPengganti } from "@/lib/tugas";
import { formatTanggal, jamBuka, jamDiZona, jamTitik, rentangWaktu, tanggalDiZona } from "@/lib/waktu";

function kataCari(teks: string) {
  return teks.trim().toLocaleLowerCase("id-ID").replace(/\s+/g, " ");
}

export default function Pengganti() {
  const { zona } = useSaya();
  const { data, galat, memuat, muat } = useMuat<ResponsPengganti>("/api/m/pengganti");
  useSegarkan(muat);
  const [cari, setCari] = useState("");
  const [semua, setSemua] = useState(false);
  const kini = useKini();
  const jam = jamDiZona(zona, kini);
  const tanggal = formatTanggal(tanggalDiZona(zona, kini)).replace(/ \d{4}$/, "");
  const jadwal = [...(data?.jadwal ?? [])].sort((a, b) => a.jamMulai - b.jamMulai);
  const perlu = ([["kini", "Belum ada gurunya, sekarang"], ["nanti", "Nanti"], ["lewat", "Terlewat, belum diabsen"]] as const)
    .map(([keadaan, judul]) => ({ keadaan, judul, isi: jadwal.filter(j => keadaanPengganti(j, jam) === keadaan) })).filter(x => x.isi.length);
  const hasil = jadwal.filter(j => [j.kelas.nama, j.guru.nama, j.mapel.nama].some(teks => kataCari(teks).includes(kataCari(cari))));

  function baris(j: JadwalUmum, bisa: boolean) {
    const [mulai, selesai] = rentangWaktu(j.waktu);
    const buka = jamBuka(j.waktu);
    const waktuBuka = !j.pertemuan && buka && jam < buka ? `Bisa diisi mulai ${jamTitik(buka)}` : "";
    const jeda = j.pertemuan ? [] : istirahatPelajaran(j.waktu, data?.istirahat).map(teksIstirahat);
    const sebab = j.statusGuru ? (j.statusGuru === "HADIR" ? "Sudah datang" : LABEL_STATUS_GURU[j.statusGuru]) : "Belum datang";
    const guru = tanpaGelar(j.guru.nama);
    const pengisi = j.pertemuan ? `Diisi ${tanpaGelar(j.pertemuan.namaGuru)}` : "";
    const keadaan = keadaanPengganti(j, jam);
    const rupa = j.pertemuan ? "isi" : keadaan === "kini" ? "tanpa-guru" : keadaan === "lewat" ? "lewat" : "nanti";
    const merah = rupa === "tanpa-guru";
    return <BarisKartu key={j.id} rupa={rupa} mulai={mulai} selesai={selesai} judul={j.kelas.nama} mapel={j.mapel.nama}
      ket={[pengisi || `${guru}, ${sebab.toLowerCase()}`, waktuBuka, ...jeda].filter(Boolean).join(". ")}>
      {bisa && <View style={{ paddingTop: 8 }}><TombolKartu jenis={merah ? "putih" : "garis"} judul="Gantikan" label={`Gantikan ${j.kelas.nama}, ${j.mapel.nama}, pukul ${jamTitik(mulai)}`}
        onPress={() => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id } })} /></View>}
    </BarisKartu>;
  }

  return <LayarBuku kepala={<Kepala judul="Gantikan guru lain" sub={tanggal} />} segarkan={muat} memuat={memuat}>
    {!data && !galat && <Ruang><Kerangka baris={4} /></Ruang>}
    {galat && <Ruang><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></Ruang>}
    {data && <>
      {perlu.map(({ keadaan, judul, isi }) => <Fragment key={keadaan}><JudulBagian>{judul}</JudulBagian>{isi.map(j => baris(j, keadaan !== "nanti"))}</Fragment>)}
      {!perlu.length && <Habis judul="Semua kelas ada gurunya" ket="Kelas yang gurunya berhalangan akan muncul di sini." />}
      <Ruang style={{ paddingHorizontal: 18 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: semua }} onPress={() => setSemua(!semua)}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <T tebal ukuran={15.5} style={{ color: W.utamaTua }}>{semua ? "Tutup daftar semua kelas" : "Lihat semua kelas hari ini"}</T>
          <Ionicons name={semua ? "chevron-up" : "chevron-down"} size={19} color={W.utamaTua} />
        </Pressable>
        {semua && <Masukan label="Cari nama guru, kelas, atau mapel" sembunyikanLabel placeholder="Cari nama guru, kelas, atau mapel"
          value={cari} onChangeText={setCari} autoCorrect={false} returnKeyType="search" />}
        {semua && !hasil.length && <T redup>{cari.trim() ? "Tidak ada jadwal yang cocok." : "Tidak ada jadwal lain hari ini."}</T>}
      </Ruang>
      {semua && !!hasil.length && <View style={{ paddingTop: 12 }}>{hasil.map(j => {
        const buka = jamBuka(j.waktu);
        return baris(j, !j.pertemuan && !!buka && jam >= buka);
      })}</View>}
    </>}
  </LayarBuku>;
}
