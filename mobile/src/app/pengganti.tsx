import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Pengganti as Ilustrasi } from "@/components/ilustrasi";
import { useMuat } from "@/lib/muat";
import type { JadwalUmum } from "@/lib/tipe";
import { Daftar, Kartu, Layar, Pesan, T, Tombol, W } from "@/components/ui";
import { Chip, HeroSub, Kerangka, KotakWaktu, LatarStatus } from "@/components/v2";

const PALET = [["#FFE8DC", "#B24A12"], ["#EEE6FF", "#6A44C2"], ["#E1F2EA", W.utama]];

export default function Pengganti() {
  const { data, galat, memuat, muat } = useMuat<{ jadwal: JadwalUmum[] }>("/api/m/pengganti");
  const [semua, setSemua] = useState(false);
  const jadwal = data?.jadwal ?? [];
  const kosong = jadwal.filter(j => !j.pertemuan);
  const tampil = semua ? jadwal : kosong;
  const buka = (id: string) => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: id } });

  if (!data && !galat) return <Layar><HeroSub judul="Guru pengganti" sub="Memuat jadwal…" /><Kerangka baris={4} /></Layar>;
  return (<View style={{ flex: 1 }}>
    <Daftar data={tampil} refreshing={memuat} onRefresh={muat} contentContainerStyle={{ gap: 10 }} renderItem={({ item: j, index }) => {
      const [latar, warna] = PALET[index % PALET.length];
      const jam = j.jamMulai === j.jamSelesai ? String(j.jamMulai) : `${j.jamMulai}–${j.jamSelesai}`;
      const utama = index === 0 && !j.pertemuan;
      const info = <View accessible accessibilityLabel={`Jam ${jam}, ${j.mapel.nama} kelas ${j.kelas.nama}, ${j.guru.nama}, ${j.waktu}${j.pertemuan ? ", diisi " + j.pertemuan.namaGuru : ""}`}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <KotakWaktu atas="Jam" bawah={jam} latar={latar} warna={warna} />
        <View style={{ flex: 1 }}>
          <T numberOfLines={2} berat={700} ukuran={15}>{j.mapel.nama} · {j.kelas.nama}</T>
          <T numberOfLines={1} ukuran={12} style={{ color: "#586A63" }}>{j.guru.nama}
            {j.pertemuan ? <T berat={700} ukuran={12} style={{ color: W.hadir }}> · diisi {j.pertemuan.namaGuru}</T> : null}</T>
        </View>
      </View>;
      return <Kartu style={p.kartu}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {info}
          {!utama && !j.pertemuan && <Pressable accessibilityRole="button" accessibilityLabel={`Gantikan ${j.mapel.nama} ${j.kelas.nama}`} onPress={() => buka(j.id)}
            style={({ pressed }) => [p.kecil, pressed && { opacity: 0.7 }]}>
            <T berat={700} ukuran={13} style={{ color: W.utama }}>Gantikan</T>
          </Pressable>}
        </View>
        {utama && <Tombol judul="Gantikan" onPress={() => buka(j.id)} />}
      </Kartu>;
    }}>
      <HeroSub judul="Guru pengganti" sub="Gantikan guru yang berhalangan" />
      <View style={p.info}>
        <Ilustrasi width={72} height={64} />
        <T berat={500} ukuran={13} style={{ flex: 1, color: "#1E3A8A", lineHeight: 19 }}>Ada guru berhalangan? Pilih jadwalnya, lalu isi absen &amp; catatan mengajar sebagai pengganti.</T>
      </View>
      <Chip<"kosong" | "semua"> nilai={semua ? "semua" : "kosong"} onUbah={k => setSemua(k === "semua")} pilihan={[
        { kunci: "kosong", label: `Belum diisi ${kosong.length}` }, { kunci: "semua", label: `Semua ${jadwal.length}` },
      ]} />
      {galat && <Pesan jenis="galat" teks={galat} />}
      {data && !tampil.length && <Kartu><T redup>{jadwal.length ? "Semua jadwal sudah diisi." : "Tidak ada jadwal lain hari ini."}</T></Kartu>}
    </Daftar>
    <LatarStatus />
  </View>);
}

const p = StyleSheet.create({
  info: { marginTop: 4, backgroundColor: W.biruMuda, borderRadius: 20, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  kartu: { borderRadius: 18, gap: 10 },
  kecil: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: "#E1F2EA", alignItems: "center", justifyContent: "center" },
});
