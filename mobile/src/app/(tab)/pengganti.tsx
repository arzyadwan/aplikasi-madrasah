import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Ket } from "@/components/jam";
import { useMuat } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type JadwalUmum } from "@/lib/tipe";
import { jamBuka, jamDiZona, jamTitik, rentangWaktu, teksJam } from "@/lib/waktu";
import { huruf, Kartu, Layar, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, Chip, HeroSub, KartuDaftar, Kerangka } from "@/components/v2";

import { NAMA_SEKOLAH } from "@/lib/merek";

export default function Pengganti() {
  const { zona } = useSaya();
  const { data, galat, memuat, muat } = useMuat<{ jadwal: JadwalUmum[] }>("/api/m/pengganti");
  const [cari, setCari] = useState("");
  const [semua, setSemua] = useState(false);
  const [kini, setKini] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    setKini(new Date());
    const timer = setInterval(() => setKini(new Date()), 30000);
    return () => clearInterval(timer);
  }, []));
  const jadwal = data?.jadwal ?? [];
  const menitMulai = (waktu: string) => {
    const nilai = waktu.match(/\d{2}:\d{2}/)?.[0] ?? "99:99";
    return Number(nilai.slice(0, 2)) * 60 + Number(nilai.slice(3));
  };
  const sekarang = menitMulai(jamDiZona(zona, kini));
  const berhalangan = (j: JadwalUmum) => !!j.statusGuru && j.statusGuru !== "HADIR";
  // Guru yang sudah absen hadir dianggap mengajar sendiri; tetap bisa digantikan lewat "Semua"
  const kosong = jadwal.filter(j => !j.pertemuan && (berhalangan(j) || (j.statusGuru !== "HADIR" && menitMulai(j.waktu) <= sekarang)));
  const kata = cari.trim().toLocaleLowerCase("id-ID").replace(/\s+/g, " ");
  const dasar = kata || semua ? jadwal : kosong;
  const tampil = dasar.filter(j => [j.kelas.nama, j.guru.nama, j.mapel.nama].some(teks =>
    teks.toLocaleLowerCase("id-ID").replace(/\s+/g, " ").includes(kata),
  )).sort((a, b) => semua ? a.jamMulai - b.jamMulai
    : Number(berhalangan(b)) - Number(berhalangan(a)) || a.jamMulai - b.jamMulai);
  const buka = (id: string) => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: id } });

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <Layar penuh segarkan={muat} memuat={memuat}>
      <HeroSub terang judul="Isi Guru Pengganti" sub={NAMA_SEKOLAH} />
      <View style={p.cari}>
        <Ionicons name="search-outline" size={20} color={W.redup} />
        <TextInput accessibilityLabel="Cari nama guru atau kelas" placeholder="Cari nama guru atau kelas…" placeholderTextColor={W.redup}
          value={cari} onChangeText={setCari} autoCorrect={false} returnKeyType="search" style={p.masukan} />
      </View>
      {!kata && <Chip<"kosong" | "semua"> nilai={semua ? "semua" : "kosong"} onUbah={k => setSemua(k === "semua")} pilihan={[
        { kunci: "kosong", label: `Perlu pengganti, ${kosong.length}` }, { kunci: "semua", label: `Semua kelas, ${jadwal.length}` },
      ]} />}
      {!data && !galat && <Kerangka baris={4} />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
      {data && !tampil.length && <Kartu><T redup>{kata ? "Tidak ada jadwal yang cocok." : jadwal.length ? "Belum ada kelas yang perlu digantikan." : "Tidak ada jadwal lain hari ini."}</T></Kartu>}
      {tampil.length > 0 && <KartuDaftar>{tampil.map((j, i) => {
        const judul = `${j.kelas.nama} · ${singkatMapel(j.mapel.nama)}`;
        const [jamMulai, jamSelesai] = rentangWaktu(j.waktu);
        const alasan = j.pertemuan ? `Diisi ${j.pertemuan.namaGuru.split(",")[0]}`
          : `Guru: ${j.guru.nama.split(",")[0]}`;
        const keadaan = j.pertemuan ? undefined : { teks: j.statusGuru ? LABEL_STATUS_GURU[j.statusGuru] : "Belum absen", warna: j.statusGuru === "HADIR" ? W.utamaTua : W.kuning };
        const mulai = jamBuka(j.waktu);
        const belumBuka = !!mulai && jamDiZona(zona, kini) < mulai;
        return <BarisDaftar key={j.id} akhir={i === tampil.length - 1} judul={judul} status={keadaan} sub={`Jam ${teksJam(j.jamMulai, j.jamSelesai)} · ${jamTitik(jamMulai)}–${jamTitik(jamSelesai)}
${alasan}`}
          label={`${judul}, jam ${teksJam(j.jamMulai, j.jamSelesai)}, ${alasan}${keadaan ? `, ${keadaan.teks}` : ""}${j.pertemuan ? "" : belumBuka ? `. Bisa diisi mulai ${jamTitik(mulai)}` : ". Ketuk untuk menggantikan"}`}
          onPress={j.pertemuan || belumBuka ? undefined : () => buka(j.id)}
          kanan={j.pertemuan ? <Ket jenis="ok" teks="Sudah diisi" /> : belumBuka ? <Ket jenis="abu" teks={`Dibuka ${jamTitik(mulai)}`} /> : <View style={p.ganti}><T tebal ukuran={14} style={{ color: W.utama }}>Pilih</T><Ionicons name="arrow-forward" size={17} color={W.utama} /></View>} />;
      })}</KartuDaftar>}
    </Layar>
  </View>;
}

const p = StyleSheet.create({
  cari: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: W.garis, borderRadius: 8, backgroundColor: W.putih },
  masukan: { flex: 1, minHeight: 46, color: W.teks, fontSize: 14, ...huruf(500) },
  ganti: { flexDirection: "row", gap: 6, alignItems: "center" },
});
