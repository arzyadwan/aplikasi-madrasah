import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Chip, Hero, KotakWaktu } from "@/components/v2";
import { useMuat } from "@/lib/muat";
import { inisialNama, singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import type { ItemRiwayat } from "@/lib/tipe";
import { formatTanggal, tanggalDiZona } from "@/lib/waktu";
import { Daftar, Kartu, Memuat, Pesan, T, W } from "@/components/ui";

const LABEL = { S: "sakit", I: "izin", A: "alpa" } as const;
const SEMUA = "__semua__";

export default function Riwayat() {
  const { data, galat, memuat, muat } = useMuat<{ riwayat: ItemRiwayat[] }>("/api/m/riwayat");
  const { zona } = useSaya();
  const [kelas, setKelas] = useState(SEMUA);
  useFocusEffect(useCallback(() => { void muat(); }, [muat]));
  const semua = data?.riwayat ?? [];
  const pilihan = Array.from(new Set(semua.map(p => p.kelas))).sort();
  const aktif = pilihan.includes(kelas) ? kelas : SEMUA;
  const tampil = aktif !== SEMUA ? semua.filter(p => p.kelas === aktif) : semua;
  const hadir = tampil.reduce((n, p) => n + p.rekap.H, 0);
  const total = tampil.reduce((n, p) => n + p.rekap.H + p.rekap.S + p.rekap.I + p.rekap.A, 0);
  const statistik = [[tampil.length, "Pertemuan"]];
  if (tampil.every(p => typeof p.diperiksa === "boolean")) {
    statistik.push([tampil.filter(p => p.diperiksa).length, "Diperiksa"]);
  }
  if (total) statistik.push([`${Math.round(100 * hadir / total)}%`, "Siswa hadir"]);
  const hariIni = tanggalDiZona(zona);

  if (!data && !galat) return <Memuat />;
  return (
    <Daftar data={tampil} refreshing={memuat} onRefresh={muat} contentContainerStyle={{ gap: 10 }} renderItem={({ item: p, index }) => {
      const [hari, bulan] = formatTanggal(p.tanggal, false).split(" ");
      const [latar, warna] = p.pengganti ? ["#FFE8DC", "#B24A12"] : p.diperiksa ? [W.biruMuda, W.biru] : ["#E1F2EA", W.utama];
      const rekap = [`${p.rekap.H} hadir`, ...(["S", "I", "A"] as const).filter(k => p.rekap[k] > 0).map(k => `${p.rekap[k]} ${LABEL[k]}`), `Jam ${p.jamMulai}–${p.jamSelesai}`];
      const status = typeof p.diperiksa === "boolean" ? p.diperiksa ? "Diperiksa" : "Menunggu periksa" : null;
      return <View style={{ gap: 6 }}>
        {tampil[index - 1]?.tanggal !== p.tanggal && <T berat={700} ukuran={12} style={{ color: "#586A63", marginTop: index ? 6 : 0 }}>
          {p.tanggal === hariIni ? "Hari ini" : formatTanggal(p.tanggal).replace(/ \d{4}$/, "")}</T>}
        <Kartu style={r.kartu}>
          <View accessible accessibilityLabel={`${formatTanggal(p.tanggal)}, ${p.mapel} kelas ${p.kelas}${p.pengganti ? ", sebagai pengganti" : ""}. ${status ? status + ". " : ""}${p.materi}. ${rekap.join(", ")}`}
            style={{ flexDirection: "row", gap: 12 }}>
            <KotakWaktu besarDulu atas={hari} bawah={bulan.slice(0, 3)} latar={latar} warna={warna} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 8, rowGap: 2 }}>
                <T berat={700}>{singkatMapel(p.mapel)} · {p.kelas}{p.pengganti ? " (pengganti)" : ""}</T>
                {status && <T berat={700} ukuran={11} style={{ color: p.diperiksa ? W.hadir : W.kuning, marginTop: 2 }}>{status}</T>}
              </View>
              <T ukuran={13} style={{ color: "#33443E" }}>{p.materi}</T>
              {p.kd && <T ukuran={12} style={{ color: "#586A63" }}>KD: {p.kd}</T>}
              <T ukuran={12} style={{ color: "#586A63" }}>{rekap.join(" · ")}</T>
            </View>
          </View>
          {p.catatanKepala && <View style={r.catatan}>
            <View style={r.inisial}><T berat={800} ukuran={11} style={{ color: W.putih }}>{p.diperiksaOleh ? inisialNama(p.diperiksaOleh) : "KM"}</T></View>
            <T ukuran={12} style={{ flex: 1, color: "#33443E", lineHeight: 17 }}><T berat={700} ukuran={12} style={{ color: "#33443E" }}>{p.diperiksaOleh ?? "Kepala madrasah"}: </T>{p.catatanKepala}</T>
          </View>}
        </Kartu>
      </View>;
    }}>
      <Hero style={r.hero}>
        <T berat={800} ukuran={22} style={{ color: W.putih, letterSpacing: -0.3 }}>Riwayat mengajar</T>
        {data && <View style={{ flexDirection: "row", gap: 8 }}>
          {statistik.map(([nilai, label]) => <View key={label} style={r.stat}>
            <T ringkas berat={800} ukuran={20} style={{ color: W.putih }}>{nilai}</T><T ringkas ukuran={11} style={{ color: "#CFE8DD" }}>{label}</T>
          </View>)}
        </View>}
      </Hero>
      <Chip<string> nilai={aktif} onUbah={setKelas} pilihan={[
        { kunci: SEMUA, label: "30 hari", labelAkses: "Semua kelas, 30 hari terakhir" },
        ...pilihan.map(k => ({ kunci: k, label: k })),
      ]} />
      {galat && <Pesan jenis="galat" teks={galat} />}
      {data && !tampil.length && <Kartu><T redup>Belum ada catatan mengajar.</T></Kartu>}
    </Daftar>
  );
}

const r = StyleSheet.create({
  hero: { marginHorizontal: -16, marginTop: -16, paddingTop: 22, paddingBottom: 20, gap: 14, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  stat: { flex: 1, backgroundColor: "#1B7258", padding: 10, borderRadius: 14 },
  kartu: { borderRadius: 18, gap: 10 },
  catatan: { backgroundColor: W.latar, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", gap: 8, alignItems: "flex-start" },
  inisial: { width: 26, height: 26, borderRadius: 13, backgroundColor: W.utama, alignItems: "center", justifyContent: "center" },
});
