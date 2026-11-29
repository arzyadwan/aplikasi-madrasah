import { Avatar, Chip, Hero } from "@/components/v2";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useMuat } from "@/lib/muat";
import { inisialNama, namaPanggilan } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type ResponsWali } from "@/lib/tipe";
import { formatTanggal, tanggalDiZona } from "@/lib/waktu";
import { Baris, Daftar, Judul, Kartu, Memuat, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";

const WARNA: Record<string, [string, string]> = { S: [W.biru, "#EEF2FF"], I: [W.kuning, "#FFF6E5"], A: [W.merah, W.merahMuda] };
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function KelasSaya() {
  const { pengguna: u, zona } = useSaya();
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(hariIni);
  const [kelasId, setKelasId] = useState(u.kelasWali[0]?.id ?? "");
  const { data, galat, memuat, muat } = useMuat<ResponsWali>(`/api/m/wali?kelas=${kelasId}&tanggal=${tanggal}`);

  const [jadwalId, setJadwalId] = useState("");
  const jam = data?.jadwal.find(j => j.id === jadwalId) ?? data?.jadwal[0];

  const absen = data?.siswa.flatMap(siswa => {
    const jamAbsen = data.jadwal.flatMap(j => {
      const kode = data.status[siswa.id]?.[j.id];
      return kode && kode !== "H" ? [{ kode, jam: j.jamMulai === j.jamSelesai ? String(j.jamMulai) : j.jamMulai + "–" + j.jamSelesai }] : [];
    });
    return jamAbsen.length ? [{ ...siswa, jamAbsen }] : [];
  }) ?? [];
  const persenHari = data?.sepekan?.find(h => h.tanggal === tanggal)?.persen ?? null;
  const info = data && (persenHari != null || absen.length)
    ? [persenHari != null ? persenHari + "% hadir" : "", absen.length + " tidak hadir"].filter(Boolean).join(" · ")
    : undefined;

  return (
    <Daftar data={jam ? data?.siswa ?? [] : []} refreshing={memuat} onRefresh={muat}
      renderItem={({ item }) => {
        const kode = jam && data?.status[item.id]?.[jam.id];
        const status = kode ? LABEL_STATUS_SISWA[kode] : "Belum diisi";
        return <View accessible accessibilityLabel={item.nama + ", jam ke-" + jam?.jamMulai + ", " + status}>
          <Kartu><Baris><Avatar nama={item.nama} status={kode} size={36} /><T tebal style={{ flex: 1 }}>{item.nama}</T><T>{status}</T></Baris></Kartu>
        </View>;
      }}
      ListFooterComponent={<T redup ukuran={12}>Rekap bulanan (Excel) bisa diunduh dari versi web, menu Kelas Saya.</T>}>
      <Hero style={k.hero}>
        <Baris style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T ukuran={12} style={{ color: "#BFE0D3" }}>Wali kelas</T>
            <T ringkas berat={800} ukuran={22} style={{ color: W.putih, letterSpacing: -0.3 }}>Kelas {data?.kelas.nama ?? u.kelasWali.find(x => x.id === kelasId)?.nama}</T>
          </View>
          {data && <T berat={700} ukuran={12} style={k.jumlah}>{data.siswa.length} siswa</T>}
        </Baris>
        {!!data?.sepekan?.length && <View style={k.grafik}>
          {data.sepekan.map(h => {
            const label = HARI[new Date(h.tanggal + "T00:00:00Z").getUTCDay()];
            const pilih = h.tanggal === tanggal;
            return <Pressable key={h.tanggal} accessibilityRole="button" accessibilityState={{ selected: pilih }}
              accessibilityLabel={`${formatTanggal(h.tanggal)}, ${h.persen == null ? "belum ada data" : h.persen + "% hadir"}`}
              onPress={() => setTanggal(h.tanggal)} style={{ flex: 1, alignItems: "center", gap: 4 }}>
              <View style={{ alignSelf: "stretch", height: h.persen == null ? 4 : Math.max(6, h.persen * 0.44), borderRadius: 6,
                backgroundColor: pilih ? W.emas : h.persen == null ? "#1F6E55" : "#2E8A6C" }} />
              <T ringkas berat={pilih ? 700 : 400} ukuran={10} style={{ color: pilih ? W.putih : "#CFE8DD" }}>{label}</T>
            </Pressable>;
          })}
        </View>}
      </Hero>
      <NavTanggal style={{ marginTop: -56 }} tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={setTanggal} info={info} infoWarna={W.kuning} />
      {u.kelasWali.length > 1 && <Chip<string> nilai={kelasId} onUbah={setKelasId} pilihan={u.kelasWali.map(x => ({ kunci: x.id, label: "Kelas " + x.nama }))} />}
      {memuat && <Memuat />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol judul="Coba lagi" onPress={muat} /></>}
      {data && (
        <>
          <T berat={700} ukuran={15} style={{ marginTop: 4 }}>{tanggal === hariIni ? "Tidak hadir hari ini" : "Tidak hadir pada tanggal ini"}</T>
          {absen.length ? absen.map(siswa => {
            const kode = siswa.jamAbsen[0].kode;
            const [warna, latar] = WARNA[kode] ?? [W.redup, W.latar];
            const sama = siswa.jamAbsen.every(j => j.kode === kode);
            const sub = sama
              ? siswa.jamAbsen.length === data.jadwal.length ? "Semua jam" : "Jam " + siswa.jamAbsen.map(j => j.jam).join(", ")
              : siswa.jamAbsen.map(j => LABEL_STATUS_SISWA[j.kode] + " jam " + j.jam).join(", ");
            return <View key={siswa.id} accessible accessibilityLabel={`${siswa.nama}, ${sama ? LABEL_STATUS_SISWA[kode] + ", " : ""}${sub}`} style={k.barisSiswa}>
              <View style={[k.inisial, { backgroundColor: warna }]}><T berat={800} ukuran={12} style={{ color: W.putih }}>{inisialNama(siswa.nama)}</T></View>
              <View style={{ flex: 1 }}><T numberOfLines={1} berat={700}>{siswa.nama}</T><T numberOfLines={1} redup ukuran={12}>{sub}</T></View>
              {sama && <T ringkas berat={700} ukuran={12} style={[k.pil, { color: warna, backgroundColor: latar }]}>{LABEL_STATUS_SISWA[kode]}</T>}
            </View>;
          }) : <Kartu><T redup>Belum ada ketidakhadiran tercatat.</T></Kartu>}

          <Baris style={{ marginTop: 4, alignItems: "baseline" }}>
            <T berat={700} ukuran={15} style={{ flex: 1 }}>Catatan mengajar</T>
            <T redup ukuran={12}>{data.jadwal.filter(j => j.pertemuan).length} dari {data.jadwal.length} terisi</T>
          </Baris>
          {data.jadwal.length === 0 ? <Kartu><T redup>Tidak ada jadwal.</T></Kartu> : <View style={k.daftarCatatan}>
            {data.jadwal.map((j, i) => {
              const isi = !j.pertemuan && tanggal === hariIni;
              const judul = `Jam ${j.jamMulai === j.jamSelesai ? j.jamMulai : j.jamMulai + "–" + j.jamSelesai} · ${j.mapel.nama}`;
              const kanan = j.pertemuan ? namaPanggilan(j.pertemuan.namaGuru) + (j.pertemuan.pengganti ? " (pengganti)" : "")
                : isi ? (j.guru.id === u.id ? "Isi jadwal saya" : "Isi sebagai wali") : "Tidak diisi";
              const gaya = [k.barisCatatan, i < data.jadwal.length - 1 && k.garis];
              const isiBaris = <>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: j.pertemuan ? W.hadir : W.emas }} />
                <T numberOfLines={1} berat={600} ukuran={13} style={{ flex: 1 }}>{judul}</T>
                <T numberOfLines={1} berat={j.pertemuan ? 400 : 700} ukuran={12} style={{ maxWidth: "45%", color: isi ? W.utama : j.pertemuan ? W.redup : W.merah }}>{kanan}</T>
              </>;
              const label = j.pertemuan
                ? `${judul}, diisi ${j.pertemuan.namaGuru}. Hadir ${j.pertemuan.rekap.H}, sakit ${j.pertemuan.rekap.S}, izin ${j.pertemuan.rekap.I}, alpa ${j.pertemuan.rekap.A}`
                : `${judul}, ${j.guru.nama}, ${kanan}`;
              return isi
                ? <Pressable key={j.id} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [...gaya, pressed && { opacity: 0.6 }]}
                    onPress={() => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id } })}>{isiBaris}</Pressable>
                : <View key={j.id} accessible accessibilityLabel={label} style={gaya}>{isiBaris}</View>;
            })}
          </View>}

          {jam && (
            <Kartu>
              <Judul kecil>Kehadiran per jam pelajaran</Judul>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {data.jadwal.map(j => <Tombol key={j.id} terpilih={jam.id === j.id} judul={`Jam ${j.jamMulai}`} jenis={jam.id === j.id ? "utama" : "garis"} onPress={() => setJadwalId(j.id)} />)}
              </View>
              <T tebal>Jam ke-{jam.jamMulai} · {jam.mapel.nama}</T>
            </Kartu>
          )}
        </>
      )}
    </Daftar>
  );
}

const k = StyleSheet.create({
  hero: { marginHorizontal: -16, marginTop: -16, paddingTop: 22, paddingBottom: 64, gap: 12 },
  jumlah: { backgroundColor: "#1B7258", color: W.putih, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, overflow: "hidden" },
  grafik: { flexDirection: "row", alignItems: "flex-end", gap: 8, height: 60 },
  barisSiswa: { backgroundColor: W.putih, borderRadius: 16, padding: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  inisial: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  pil: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, overflow: "hidden" },
  daftarCatatan: { backgroundColor: W.putih, borderRadius: 16, paddingVertical: 4, paddingHorizontal: 12 },
  barisCatatan: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 },
  garis: { borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
});
