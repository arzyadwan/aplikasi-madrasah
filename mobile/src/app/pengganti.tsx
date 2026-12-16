import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Ket } from "@/components/jam";
import { useMuat } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type JadwalUmum } from "@/lib/tipe";
import { jamBuka, jamDiZona, jamTitik, teksJam } from "@/lib/waktu";
import { Kartu, Layar, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, Chip, HeroSub, KartuDaftar, Kerangka, LatarStatus } from "@/components/v2";

export default function Pengganti() {
  const { zona } = useSaya();
  const { data, galat, memuat, muat } = useMuat<{ jadwal: JadwalUmum[] }>("/api/m/pengganti");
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
  const tampil = (semua ? jadwal : kosong).slice().sort((a, b) => (semua ? a.jamMulai - b.jamMulai : Number(berhalangan(b)) - Number(berhalangan(a)) || a.jamMulai - b.jamMulai));
  const buka = (id: string) => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: id } });

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <Layar segarkan={muat} memuat={memuat}>
      <HeroSub judul="Guru pengganti" sub="Pilih kelas yang Anda gantikan" />
      <Chip<"kosong" | "semua"> nilai={semua ? "semua" : "kosong"} onUbah={k => setSemua(k === "semua")} pilihan={[
        { kunci: "kosong", label: `Perlu pengganti, ${kosong.length}` }, { kunci: "semua", label: `Semua kelas, ${jadwal.length}` },
      ]} />
      {!data && !galat && <Kerangka baris={4} />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
      {data && !tampil.length && <Kartu><T redup>{jadwal.length ? "Belum ada kelas yang perlu digantikan." : "Tidak ada jadwal lain hari ini."}</T></Kartu>}
      {tampil.length > 0 && <KartuDaftar>{tampil.map((j, i) => {
        const judul = `${singkatMapel(j.mapel.nama)}, kelas ${j.kelas.nama}`;
        const alasan = j.pertemuan ? `Diisi ${j.pertemuan.namaGuru.split(",")[0]}`
          : `${j.guru.nama.split(",")[0]}${berhalangan(j) ? `, ${LABEL_STATUS_GURU[j.statusGuru!].toLowerCase()}` : j.statusGuru ? ", hadir" : ", belum absen"}`;
        const mulai = jamBuka(j.waktu);
        const belumBuka = !!mulai && jamDiZona(zona, kini) < mulai;
        return <BarisDaftar key={j.id} akhir={i === tampil.length - 1} judul={judul} sub={`Jam ${teksJam(j.jamMulai, j.jamSelesai)}. ${alasan}`}
          label={`${judul}, jam ${teksJam(j.jamMulai, j.jamSelesai)}, ${alasan}${j.pertemuan ? "" : belumBuka ? `. Bisa diisi mulai ${jamTitik(mulai)}` : ". Ketuk untuk menggantikan"}`}
          onPress={j.pertemuan || belumBuka ? undefined : () => buka(j.id)}
          kanan={j.pertemuan ? <Ket jenis="ok" teks="Terisi" /> : belumBuka ? <Ket jenis="abu" teks={`Dibuka ${jamTitik(mulai)}`} /> : <View style={p.ganti}><T berat={700} ukuran={14} style={{ color: W.utama }}>Gantikan</T></View>} />;
      })}</KartuDaftar>}
    </Layar>
    <LatarStatus />
  </View>;
}

const p = StyleSheet.create({
  ganti: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: W.utamaMuda, alignItems: "center", justifyContent: "center" },
});
