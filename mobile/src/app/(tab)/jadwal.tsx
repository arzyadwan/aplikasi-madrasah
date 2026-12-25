import { Redirect } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { DaftarPelajaran, useJadwalSaya } from "@/components/beranda-guru";
import { BarisIstirahat, Daftar, Habis, Kepala, LayarBuku, Lis, Ruang, Waktu } from "@/components/buku";
import { Pesan, T, Tombol, W } from "@/components/ui";
import { getar, Kerangka } from "@/components/v2";
import { istirahatPelajaran, selipkanIstirahat, teksIstirahat } from "@/lib/istirahat";
import { useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { formatTanggal, jamTitik, rentangWaktu } from "@/lib/waktu";

export default function Jadwal() {
  const { pengguna } = useSaya();
  return pengguna.peran === "GURU" || pengguna.mengajar ? <JadwalMengajar /> : <Redirect href="/" />;
}

const tanpaTahun = (tanggal: string) => formatTanggal(tanggal).replace(/ \d{4}$/, "");

function JadwalMengajar() {
  const { pengguna } = useSaya();
  const { data, memuat, offline, galat, muat, hari, kini, segar, libur, jadwal, istirahat } = useJadwalSaya();
  useSegarkan(muat);
  const [dipilih, setDipilih] = useState<string | null>(null);
  const sepekan = data?.sepekan ?? [];
  const tanggal = sepekan.find((h) => h.tanggal === dipilih)?.tanggal ?? sepekan.find((h) => h.tanggal === hari)?.tanggal ?? sepekan[0]?.tanggal ?? data?.data.tanggal ?? hari;
  const lain = tanggal === data?.data.tanggal ? null : sepekan.find((h) => h.tanggal === tanggal);
  const namaLibur = lain ? lain.libur : libur;
  const kosong = lain ? !lain.jadwal.length || !!lain.libur : !jadwal.length;

  return <LayarBuku segarkan={muat} memuat={memuat} kepala={<>
    <Kepala akar={pengguna.peran === "GURU"} judul="Jadwal mengajar" sub={tanggal === hari ? `Hari ini, ${tanpaTahun(tanggal)}` : tanpaTahun(tanggal)} />
    {sepekan.length > 0 && <View accessibilityRole="tablist" style={s.pekan}>{sepekan.map((h) => {
      const aktif = h.tanggal === tanggal;
      return <Pressable key={h.tanggal} accessibilityRole="tab" accessibilityState={{ selected: aktif }} accessibilityLabel={`${tanpaTahun(h.tanggal)}${h.tanggal === hari ? ", hari ini" : ""}`}
        onPress={() => { getar(); setDipilih(h.tanggal); }} style={[s.hari, aktif && { backgroundColor: W.utamaTua }]}>
        <T ringkas berat={600} ukuran={14} style={{ color: aktif ? W.putih : W.redup }}>{formatTanggal(h.tanggal).slice(0, 3)}</T>
        <T ringkas berat={700} ukuran={19} style={{ color: aktif ? W.putih : h.libur ? W.redup : W.teks }}>{Number(h.tanggal.slice(8))}</T>
        <View style={[s.titik, h.tanggal === hari && { backgroundColor: aktif ? W.emas : W.utama }]} />
      </Pressable>;
    })}</View>}
  </>}>
    {galat && <Ruang><Pesan jenis="galat" teks={galat} /></Ruang>}
    {data && !segar && <Ruang><Pesan jenis="antre" teks={`Jadwal ini tersimpan ${data.data.tanggalTeks}. Sambungkan internet untuk memperbaruinya.`} /></Ruang>}
    {!data && <Ruang>{memuat ? <Kerangka baris={4} /> : <Tombol jenis="garis" judul="Muat ulang jadwal" onPress={muat} />}</Ruang>}
    {!data && offline && <Ruang><Pesan jenis="antre" teks="Belum ada jadwal tersimpan di HP ini. Sambungkan internet dulu." /></Ruang>}
    {data && kosong && <Habis ikon="calendar-outline" judul={namaLibur ? "Libur" : "Tidak ada jadwal mengajar"} ket={namaLibur ?? undefined} />}
    {!kosong && (lain
      ? <Daftar>{selipkanIstirahat(lain.jadwal, istirahat).map((x) => {
        if ("istirahat" in x) return <BarisIstirahat key={x.istirahat.mulai} r={x.istirahat} />;
        const j = x.pelajaran, jeda = istirahatPelajaran(j.waktu, istirahat).map(teksIstirahat);
        const [mulai, selesai] = rentangWaktu(j.waktu).map(jamTitik);
        return <Lis key={j.id} kiri={<Waktu mulai={mulai} selesai={selesai} />} judul={j.kelas} tambahan={j.mapel} tanda={jeda.map((teks) => ({ teks }))}
          label={[j.kelas, j.mapel, `pukul ${mulai} sampai ${selesai}`, ...jeda].join(", ")} />;
      })}</Daftar>
      : <DaftarPelajaran jadwal={jadwal} istirahat={istirahat} kini={kini} libur={!!libur} />)}
    {data && <T redup ukuran={14.5} style={{ padding: 18 }}>Jumat libur. Jadwal diatur operator madrasah.</T>}
  </LayarBuku>;
}

const s = StyleSheet.create({
  pekan: { flexDirection: "row", gap: 5, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderColor: W.garis },
  hari: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", borderRadius: 13 },
  titik: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
});
