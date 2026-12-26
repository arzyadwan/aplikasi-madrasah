import { Redirect } from "expo-router";
import { useState } from "react";
import { PixelRatio, Pressable, StyleSheet, View } from "react-native";
import { bukaPelajaran, tandaPelajaran, useJadwalSaya } from "@/components/beranda-guru";
import { Habis, Kepala, LayarBuku, Lembar, Ruang, Tanda } from "@/components/buku";
import { RUPA, TombolKartu, type RupaKartu } from "@/components/kartu";
import { Pesan, T, Tombol, W } from "@/components/ui";
import { getar, Kerangka } from "@/components/v2";
import { potongPelajaran, rentang } from "@/lib/garis-hari";
import { istirahatPelajaran, teksIstirahat, type Istirahat } from "@/lib/istirahat";
import { useSegarkan } from "@/lib/muat";
import { kodeMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { keadaanPelajaran } from "@/lib/tugas";
import type { ResponsHariIni } from "@/lib/tipe";
import { formatTanggal, jamTitik } from "@/lib/waktu";

export default function Jadwal() {
  const { pengguna } = useSaya();
  return pengguna.peran === "GURU" || pengguna.mengajar ? <JadwalMengajar /> : <Redirect href="/" />;
}

type HariPekan = NonNullable<ResponsHariIni["sepekan"]>[number];
type Pelajaran = HariPekan["jadwal"][number] & { tanggal: string };
const tanpaTahun = (t: string) => formatTanggal(t).replace(/ \d{4}$/, "");
const menit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3, 5));
const SKALA = 1.42, SUMBU = Math.ceil(47 * Math.min(PixelRatio.getFontScale(), 1.6));

/** Sepekan sekaligus: tinggi kotak mengikuti lama pelajaran, istirahat melintang di semua hari. */
function JadwalMengajar() {
  const { pengguna } = useSaya();
  const { data, memuat, offline, galat, muat, hari, kini, segar, libur, jadwal, istirahat = [] } = useJadwalSaya();
  useSegarkan(muat);
  const [dipilih, setDipilih] = useState<Pelajaran | null>(null);
  const sepekan = data?.sepekan ?? [];
  const semua = sepekan.flatMap((h) => h.jadwal);
  const rupa = (tanggal: string, id: string): RupaKartu => {
    const j = tanggal === hari && segar ? jadwal.find((x) => x.id === id) : undefined;
    if (!j) return "nanti";
    if (j.antre?.galat) return "ditolak";
    const k = keadaanPelajaran(j, kini, !!libur);
    return k === "libur" ? "nanti" : k;
  };
  const punyaku = dipilih?.tanggal === hari ? jadwal.find((x) => x.id === dipilih.id) : undefined;
  const bisa = punyaku && segar && !["nanti", "libur"].includes(keadaanPelajaran(punyaku, kini, !!libur));

  return <LayarBuku segarkan={muat} memuat={memuat} kepala={<Kepala akar={pengguna.peran === "GURU"} judul="Jadwal mengajar"
    sub={sepekan.length ? `${sepekan[0].tanggal.slice(0, 7) === sepekan.at(-1)!.tanggal.slice(0, 7) ? Number(sepekan[0].tanggal.slice(8)) : formatTanggal(sepekan[0].tanggal, false).replace(/ \d{4}$/, "")} sampai ${formatTanggal(sepekan.at(-1)!.tanggal, false)}` : undefined} />}>
    {galat && <Ruang><Pesan jenis="galat" teks={galat} /></Ruang>}
    {data && !segar && <Ruang><Pesan jenis="antre" teks={`Jadwal ini tersimpan ${data.data.tanggalTeks}. Sambungkan internet untuk memperbaruinya.`} /></Ruang>}
    {!data && <Ruang>{memuat ? <Kerangka baris={4} /> : <Tombol jenis="garis" judul="Muat ulang jadwal" onPress={muat} />}</Ruang>}
    {!data && offline && <Ruang><Pesan jenis="antre" teks="Belum ada jadwal tersimpan di HP ini. Sambungkan internet dulu." /></Ruang>}
    {data && !semua.length && <Habis ikon="calendar-outline" judul="Tidak ada jadwal mengajar pekan ini" />}
    {semua.length > 0 && <Pekan sepekan={sepekan} istirahat={istirahat} hari={hari} rupa={rupa} onPilih={(j) => { getar(); setDipilih(j); }} />}
    {sepekan.filter((h) => h.libur).map((h) => <T key={h.tanggal} berat={600} ukuran={15} style={{ paddingHorizontal: 14, paddingTop: 12 }}>{`${tanpaTahun(h.tanggal)} libur: ${h.libur}`}</T>)}
    {data && <T redup ukuran={14.5} style={{ paddingHorizontal: 14, paddingTop: 12 }}>Sentuh pelajaran untuk melihat rinciannya. Jumat libur. Jadwal diatur operator madrasah.</T>}
    <Lembar buka={!!dipilih} onTutup={() => setDipilih(null)} judul={dipilih ? `${dipilih.kelas}, ${dipilih.mapel}` : undefined}>
      {dipilih && <>
        <T ukuran={16}>{`${tanpaTahun(dipilih.tanggal)}, ${jamTitik(rentang(dipilih).mulai)} sampai ${jamTitik(rentang(dipilih).selesai)}`}</T>
        {istirahatPelajaran(dipilih.waktu, istirahat).map((r) => <T key={r.mulai} redup ukuran={15}>{teksIstirahat(r)}</T>)}
        {punyaku && segar && tandaPelajaran(punyaku, kini, !!libur).map((x) => <Tanda key={x.teks} {...x} />)}
        {bisa && <TombolKartu judul={punyaku.terisi ? "Lihat absen dan materi" : "Isi sekarang"} onPress={() => { setDipilih(null); bukaPelajaran(punyaku); }} />}
        <TombolKartu jenis="garis" judul="Tutup" onPress={() => setDipilih(null)} />
      </>}
    </Lembar>
  </LayarBuku>;
}

function Pekan({ sepekan, istirahat, hari, rupa, onPilih }: { sepekan: HariPekan[]; istirahat: Istirahat[]; hari: string; rupa: (t: string, id: string) => RupaKartu; onPilih: (j: Pelajaran) => void }) {
  const waktu = sepekan.flatMap((h) => h.jadwal.map(rentang));
  const awal = Math.min(...waktu.map((r) => menit(r.mulai))), akhir = Math.max(...waktu.map((r) => menit(r.selesai)));
  const y = (jam: string) => (menit(jam) - awal) * SKALA;
  const jeda = istirahat.filter((r) => menit(r.mulai) > awal && menit(r.selesai) < akhir);
  // Jam mulai yang berdekatan tidak ditulis semua supaya angkanya tidak bertumpuk
  const label: string[] = [];
  for (const j of [...new Set([...jeda.flatMap((r) => [r.mulai, r.selesai]), ...waktu.map((r) => r.mulai), ...waktu.map((r) => r.selesai)])])
    if (label.every((x) => Math.abs(y(x) - y(j)) >= 20)) label.push(j);
  return <View style={{ paddingHorizontal: 10, paddingTop: 4 }}>
    <View style={{ flexDirection: "row", paddingLeft: SUMBU, gap: 4 }}>{sepekan.map((h) => {
      const kini = h.tanggal === hari;
      return <View key={h.tanggal} accessible accessibilityLabel={`${tanpaTahun(h.tanggal)}${kini ? ", hari ini" : ""}`} style={[s.hari, kini && { backgroundColor: W.utamaTua }]}>
        <T ringkas berat={600} ukuran={13} style={{ color: kini ? W.putih : W.redup }}>{formatTanggal(h.tanggal).slice(0, 3)}</T>
        <T ringkas berat={800} ukuran={17} style={{ color: kini ? W.putih : W.teks }}>{Number(h.tanggal.slice(8))}</T>
      </View>;
    })}</View>
    <View style={{ height: (akhir - awal) * SKALA + 10, marginTop: 8 }}>
      {label.map((j) => <T key={j} ringkas berat={700} ukuran={13} style={[s.jam, { top: y(j) - 2 }]}>{jamTitik(j)}</T>)}
      <View style={s.kolom}>{sepekan.map((h) => <View key={h.tanggal} style={{ flex: 1 }}>
        {h.libur && <View style={[s.kotak, s.libur, { top: 0, height: (akhir - awal) * SKALA }]}><T ringkas berat={700} ukuran={13} style={{ color: W.redup }}>Libur</T></View>}
        {!h.libur && h.jadwal.flatMap((j) => potongPelajaran(j.waktu, istirahat).filter((x) => !x.istirahat).map((x, i) => {
          const r = RUPA[rupa(h.tanggal, j.id)], [a, b] = rentang(j).mulai ? [rentang(j).mulai, rentang(j).selesai] : ["", ""];
          return <Pressable key={j.id + x.mulai} accessible={i === 0} accessibilityRole="button" accessibilityLabel={`${j.kelas}, ${j.mapel}, ${tanpaTahun(h.tanggal)}, ${jamTitik(a)} sampai ${jamTitik(b)}`}
            onPress={() => onPilih({ ...j, tanggal: h.tanggal })} style={({ pressed }) => [s.kotak, { top: y(x.mulai), height: (menit(x.selesai) - menit(x.mulai)) * SKALA - 3, backgroundColor: r.latar, borderColor: r.tepi }, pressed && { opacity: 0.7 }]}>
            <T ringkas berat={800} ukuran={13} style={{ color: r.teks, letterSpacing: -0.3 }}>{j.kelas}</T>
            {i === 0 && <T ringkas ukuran={12.5} style={{ color: r.redup }}>{kodeMapel(j.mapel, false)}</T>}
          </Pressable>;
        }))}
      </View>)}</View>
      {jeda.map((r) => <View key={r.mulai} pointerEvents="none" style={[s.jeda, { top: y(r.mulai), height: (menit(r.selesai) - menit(r.mulai)) * SKALA - 3 }]}><T ringkas redup ukuran={13}>{`Istirahat sampai ${jamTitik(r.selesai)}`}</T></View>)}
    </View>
  </View>;
}

const s = StyleSheet.create({
  hari: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 5 },
  jam: { position: "absolute", left: 0, width: SUMBU - 4, color: W.redup },
  kolom: { position: "absolute", left: SUMBU, right: 0, top: 0, bottom: 0, flexDirection: "row", gap: 4 },
  kotak: { position: "absolute", left: 0, right: 0, borderWidth: 2, borderRadius: 5, paddingHorizontal: 1, paddingTop: 4, alignItems: "center", overflow: "hidden" },
  libur: { borderColor: "#C6D1CB", backgroundColor: W.putih },
  jeda: { position: "absolute", left: SUMBU, right: 0, justifyContent: "center", alignItems: "center", borderTopWidth: 1, borderBottomWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
});
