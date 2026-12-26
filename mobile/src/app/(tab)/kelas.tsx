import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Cap, Daftar, GeserTanggal, JudulBagian, Kepala, LayarBuku, Lis, Pilih, Ruang } from "@/components/buku";
import { BarisKartu, SelaKartu } from "@/components/kartu";
import { Pesan, T, Tombol, W } from "@/components/ui";
import { Kerangka } from "@/components/v2";
import { istirahatPelajaran, istirahatSekarang, selipkanIstirahat, teksIstirahat } from "@/lib/istirahat";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type ResponsWali, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, keadaanJadwal, rentangWaktu, tanggalDiZona } from "@/lib/waktu";

const STATUS = ["A", "S", "I"] as const;
const jamKe = (mulai: number, selesai: number) => `jam ke-${mulai}${mulai === selesai ? "" : ` sampai ${selesai}`}`;

function rentang(jam: number[]) {
  const hasil: [number, number][] = [];
  for (const j of jam) {
    const akhir = hasil[hasil.length - 1];
    if (akhir && akhir[1] === j - 1) akhir[1] = j;
    else hasil.push([j, j]);
  }
  return hasil.map(([a, b]) => jamKe(a, b)).join(", ");
}

function ringkasan(jam: (StatusSiswa | null)[]) {
  if (!jam.some(Boolean)) return "Belum diabsen";
  return STATUS.flatMap(k => {
    const nomor = jam.flatMap((x, i) => x === k ? [i + 1] : []);
    return nomor.length ? [`${LABEL_STATUS_SISWA[k]}, ${rentang(nomor)}`] : [];
  }).join(", ") || "Hadir";
}

export default function KelasSaya() {
  const { pengguna: u, zona } = useSaya();
  const mengajar = u.peran === "GURU" || u.mengajar;
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(hariIni);
  const [kelasId, setKelasId] = useState(u.kelasWali[0]?.id ?? "");
  const [semua, setSemua] = useState(false);
  const { data, galat, memuat, muat } = useMuat<ResponsWali>(`/api/m/wali?kelas=${encodeURIComponent(kelasId)}&tanggal=${tanggal}`);
  useSegarkan(muat);

  const kini = tanggal < hariIni ? "24:00" : tanggal > hariIni ? "00:00" : jamDiZona(zona, new Date());
  const jadwal = data?.jadwal ?? [];
  const jumlahJam = Math.max(0, ...jadwal.map(j => j.jamSelesai));
  const siswa = (data?.siswa ?? []).map(x => ({ ...x, jam: Array.from({ length: jumlahJam }, (_, i) => {
    const j = jadwal.find(y => y.jamMulai <= i + 1 && y.jamSelesai >= i + 1);
    return j ? data?.status[x.id]?.[j.id] ?? null : null;
  }) }));
  const tidakHadir = siswa.filter(x => x.jam.some(y => y && y !== "H"));
  const nama = data?.kelas.nama ?? u.kelasWali.find(k => k.id === kelasId)?.nama;
  const sepekan = (data?.sepekan ?? []).slice(-6);
  const sudah = jadwal.filter(j => j.pertemuan).length;
  const hari = tanggal === hariIni ? "hari ini" : "pada tanggal ini";

  return <LayarBuku segarkan={muat} memuat={memuat} kepala={<Kepala akar={!mengajar}
    judul={nama ? `Kelas binaan ${nama}` : "Kelas binaan"} sub={formatTanggal(tanggal).replace(/ \d{4}$/, "")}
    kanan={<GeserTanggal tanggal={tanggal} maks={hariIni} onUbah={setTanggal} />} />}>
    {u.kelasWali.length > 1 && <Ruang><Pilih nilai={kelasId} onUbah={k => { setKelasId(k); setSemua(false); }}
      pilihan={u.kelasWali.map(k => ({ kunci: k.id, label: k.nama }))} /></Ruang>}
    {memuat && !data && <Ruang><Kerangka baris={4} /></Ruang>}
    {galat && <Ruang><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></Ruang>}

    {data && <>
      <JudulBagian>{tidakHadir.length ? `${tidakHadir.length} siswa tidak masuk ${hari}` : sudah ? "Semua siswa hadir" : "Belum ada absen"}</JudulBagian>
      {!!tidakHadir.length && <Ruang style={s.tidakHadir}>{tidakHadir.map(x => <View key={x.id} style={s.siswa}>
        <View style={s.nama}>
          <T berat={600} style={{ flex: 1 }}>{x.nama}</T>
          {STATUS.filter(k => x.jam.includes(k)).map(k => <Cap key={k} status={k} teks={LABEL_STATUS_SISWA[k]} />)}
        </View>
        <T redup ukuran={14.5}>{[
          rentang(x.jam.flatMap((v, i) => v && v !== "H" ? [i + 1] : [])).replace(/^jam/, "Jam"),
          data.keterangan?.[x.id],
        ].filter(Boolean).join(", ")}</T>
      </View>)}</Ruang>}

      <JudulBagian kanan={`${sudah} dari ${jadwal.length} sudah diabsen`}>{`Pelajaran ${hari}`}</JudulBagian>
      {jadwal.length ? <View>{selipkanIstirahat(jadwal, data.istirahat).map(x => {
        if ("istirahat" in x) return <SelaKartu key={x.istirahat.mulai} mulai={x.istirahat.mulai} kini={istirahatSekarang(data.istirahat, kini) === x.istirahat} teks={`${istirahatSekarang(data.istirahat, kini) === x.istirahat ? "Sedang istirahat" : "Istirahat"} sampai ${jamTitik(x.istirahat.selesai)}`} />;
        const j = x.pelajaran;
        const keadaan = keadaanJadwal(!!j.pertemuan, j.waktu, kini);
        const guru = j.pertemuan?.pengganti ? `${j.pertemuan.namaGuru.split(",")[0]}, pengganti` : j.guru.nama.split(",")[0];
        const bisaIsi = mengajar && u.peran !== "ADMIN" && tanggal === hariIni && !j.pertemuan && (j.guru.id === u.id || keadaan !== "NANTI");
        const [mulai, selesai] = rentangWaktu(j.waktu);
        const jeda = j.pertemuan ? [] : istirahatPelajaran(j.waktu, data.istirahat).map(teksIstirahat);
        const rupa = j.pertemuan ? "isi" : keadaan === "LEWAT" ? "lewat" : keadaan === "NANTI" ? "nanti" : "kini";
        const status = j.pertemuan ? "" : keadaan === "NANTI" ? "" : keadaan === "LEWAT" ? "Belum diabsen" : "Sedang berlangsung, belum diabsen";
        return <BarisKartu key={j.id} rupa={rupa} mulai={mulai || `Jam ${j.jamMulai}`} selesai={selesai}
          judul={singkatMapel((j.pertemuan?.mapel ?? j.mapel).nama)} ket={[guru, status, ...jeda].filter(Boolean).join(". ")}
          onPress={bisaIsi ? () => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id } }) : undefined}
          label={[singkatMapel((j.pertemuan?.mapel ?? j.mapel).nama), guru, j.pertemuan ? "sudah diabsen" : status || "nanti", ...jeda].join(", ")} />;
      })}</View> : <Ruang><T redup>Tidak ada jadwal pada tanggal ini.</T></Ruang>}

      {!!sepekan.length && <>
        <JudulBagian>Kehadiran 6 hari terakhir</JudulBagian>
        <View style={s.grafik}>{sepekan.map(h => {
          const pilih = h.tanggal === tanggal;
          const persen = h.persen;
          return <Pressable key={h.tanggal} accessibilityRole="button" accessibilityState={{ selected: pilih }}
            accessibilityLabel={`${formatTanggal(h.tanggal)}, ${persen == null ? "belum ada data" : `${persen}% hadir`}`}
            onPress={() => setTanggal(h.tanggal)} style={s.batang}>
            <T ringkas berat={700} ukuran={13.5}>{persen == null ? "-" : `${persen}%`}</T>
            <View style={[s.isiBatang, { height: persen == null ? 0 : Math.max(2, persen * 0.72), backgroundColor: pilih ? W.utamaTua : "#C9E6D7" }]} />
            <T berat={pilih ? 800 : 500} ukuran={14} style={{ color: pilih ? W.utamaTua : W.redup }}>{formatTanggal(h.tanggal).slice(0, 3)}</T>
          </Pressable>;
        })}</View>
      </>}

      {!!siswa.length && <Daftar>
        <Lis judul={semua ? "Tutup daftar siswa per jam" : "Lihat daftar siswa per jam"} terbuka={semua} onPress={() => setSemua(!semua)} />
        {semua && siswa.map((x, i) => <Lis key={x.id} judul={x.nama} kiri={<T redup style={{ width: 24, textAlign: "center" }}>{i + 1}</T>} tanda={[{ teks: ringkasan(x.jam) }]} />)}
      </Daftar>}
      <Ruang><T redup ukuran={13} style={{ textAlign: "center" }}>Rekap bulanan Excel tersedia di portal web.</T></Ruang>
    </>}
  </LayarBuku>;
}

const s = StyleSheet.create({
  tidakHadir: { paddingHorizontal: 18, paddingTop: 0, paddingBottom: 8, gap: 10 },
  siswa: { borderTopWidth: 1, borderColor: W.garis, paddingTop: 10, gap: 7 },
  nama: { flexDirection: "row", alignItems: "center", gap: 6 },
  grafik: { flexDirection: "row", alignItems: "flex-end", gap: 9, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 26 },
  batang: { flex: 1, minHeight: 44, justifyContent: "flex-end", alignItems: "center" },
  isiBatang: { width: "100%", marginTop: 4, marginBottom: 6, borderRadius: 3 },
});
