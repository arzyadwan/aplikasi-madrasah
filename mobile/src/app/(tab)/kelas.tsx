import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ket, WARNA_SISWA, type JenisKet } from "@/components/jam";
import { Judul, Kartu, Layar, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, Chip, HeroSub, KartuDaftar, Kerangka } from "@/components/v2";
import { TombolTanggal } from "@/components/ganti-tanggal";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type KeadaanJadwal, type ResponsWali, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, jamDiZona, keadaanJadwal, tanggalDiZona, teksJam } from "@/lib/waktu";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const KET: Record<KeadaanJadwal, [JenisKet, string]> = { TERISI: ["ok", "Terisi"], BERJALAN: ["emas", "Berjalan"], LEWAT: ["merah", "Belum diisi"], NANTI: ["abu", "Nanti"] };

type Siswa = ResponsWali["siswa"][number] & { jam: (StatusSiswa | null)[] };

/** [1, 2, 4] -> "1–2, 4" */
function rentang(jam: number[]) {
  const hasil: [number, number][] = [];
  for (const j of jam) {
    const akhir = hasil[hasil.length - 1];
    if (akhir && akhir[1] === j - 1) akhir[1] = j; else hasil.push([j, j]);
  }
  return hasil.map(([a, b]) => teksJam(a, b)).join(", ");
}

/** "Alpa jam 1–2, Izin jam 4" dari status tiap jam */
function ringkasan(jam: (StatusSiswa | null)[]) {
  if (!jam.some(Boolean)) return "Belum diisi";
  const bagian = (["A", "S", "I"] as const).flatMap(k => {
    const nomor = jam.flatMap((x, i) => x === k ? [i + 1] : []);
    return nomor.length ? [`${LABEL_STATUS_SISWA[k]} jam ${rentang(nomor)}`] : [];
  });
  return bagian.length ? bagian.join(", ") : "Hadir";
}

function BarisTidakHadir({ s: siswa, akhir }: { s: Siswa; akhir: boolean }) {
  const status = (["A", "S", "I"] as const).filter(k => siswa.jam.includes(k));
  return <View accessible accessibilityLabel={`${siswa.nama}, ${ringkasan(siswa.jam)}`} style={[s.tidakHadir, !akhir && s.garis]}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><T berat={700} ukuran={15}>{siswa.nama}</T></View>
      {status.map(k => <Ket key={k} jenis={k} teks={LABEL_STATUS_SISWA[k]} />)}
    </View>
    <View style={{ flexDirection: "row", gap: 4 }}>{siswa.jam.map((x, i) => <View key={i} style={[s.kotak, x ? { backgroundColor: x === "H" ? WARNA_SISWA.H.latar : WARNA_SISWA[x].kuat } : s.kosong]}>
      <T berat={700} ukuran={13} style={{ color: !x ? "#6B7C75" : x === "H" ? W.utama : W.putih }}>{i + 1}</T>
    </View>)}</View>
  </View>;
}

export default function KelasSaya() {
  const { pengguna: u, zona } = useSaya();
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(hariIni);
  const [tanggalTerbuka, setTanggalTerbuka] = useState(false);
  const [kelasId, setKelasId] = useState(u.kelasWali[0]?.id ?? "");
  const [semua, setSemua] = useState(false);
  const { data, galat, memuat, muat } = useMuat<ResponsWali>(`/api/m/wali?kelas=${encodeURIComponent(kelasId)}&tanggal=${tanggal}`);
  useSegarkan(muat);

  const kini = tanggal < hariIni ? "24:00" : tanggal > hariIni ? "00:00" : jamDiZona(zona, new Date());
  const jadwal = data?.jadwal ?? [];
  const jumlahJam = Math.max(0, ...jadwal.map(j => j.jamSelesai));
  const siswa: Siswa[] = (data?.siswa ?? []).map(x => ({ ...x, jam: Array.from({ length: jumlahJam }, (_, i) => {
    const j = jadwal.find(y => y.jamMulai <= i + 1 && y.jamSelesai >= i + 1);
    return j ? data!.status[x.id]?.[j.id] ?? null : null;
  }) }));
  const tidakHadir = siswa.filter(x => x.jam.some(y => y && y !== "H"));
  const jamKosong = Array.from({ length: jumlahJam }, (_, i) => i + 1).filter(jam => !jadwal.some(j => j.pertemuan && j.jamMulai <= jam && j.jamSelesai >= jam));
  const nama = data?.kelas.nama ?? u.kelasWali.find(k => k.id === kelasId)?.nama ?? "Kelas saya";
  const sepekan = (data?.sepekan ?? []).slice(-6);

  const belumDicatat = jadwal.filter(j => !j.pertemuan && keadaanJadwal(false, j.waktu, kini) !== "NANTI").length;
  const persen = data?.sepekan?.find(h => h.tanggal === tanggal)?.persen;
  return <Layar penuh segarkan={muat} memuat={memuat}>
    <StatusBar style="dark" />
    <HeroSub terang tanpaKembali={u.peran !== "GURU"} judul={`Pantauan Kelas ${nama}`} sub={`Wali Kelas · ${formatTanggal(tanggal)}`}
      kanan={<TombolTanggal tanggal={tanggal} terbuka={tanggalTerbuka} onPress={() => setTanggalTerbuka(!tanggalTerbuka)} />} />
    {tanggalTerbuka && <NavTanggal tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={setTanggal} />}
    {u.kelasWali.length > 1 && <Chip nilai={kelasId} onUbah={k => { setKelasId(k); setSemua(false); }} pilihan={u.kelasWali.map(k => ({ kunci: k.id, label: `Kelas ${k.nama}` }))} />}
    {memuat && !data && <Kerangka baris={4} />}
    {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}

    {data && <>
      <View style={[s.ringkasan, belumDicatat > 0 && { backgroundColor: W.kuningMuda, borderColor: "#FDE68A" }]}>
        <Ionicons name="information-circle-outline" color={belumDicatat ? W.kuning : W.utamaTua} size={17} />
        <T ukuran={13} style={{ color: belumDicatat ? W.kuning : W.utamaTua }}>
          {jadwal.length} pelajaran · {belumDicatat} kosong{persen != null ? ` · ${persen}% hadir` : ""}
        </T>
      </View>
      <View style={s.bagian}>
        {jadwal.length ? <KartuDaftar>{jadwal.map((j, i) => {
          const keadaan = keadaanJadwal(!!j.pertemuan, j.waktu, kini);
          const [jenis] = KET[keadaan];
          const teks = j.pertemuan ? "Sudah dicatat" : keadaan === "NANTI" ? "Mendatang" : "Kosong";
          const guru = j.pertemuan?.pengganti ? `${j.pertemuan.namaGuru.split(",")[0]}, pengganti` : j.guru.id === u.id ? "Anda" : j.guru.nama.split(",")[0];
          const bisaIsi = tanggal === hariIni && !j.pertemuan && (j.guru.id === u.id || keadaan !== "NANTI");
          const judul = `Jam ${teksJam(j.jamMulai, j.jamSelesai)} · ${singkatMapel((j.pertemuan?.mapel ?? j.mapel).nama)}`;
          const rekap = { H: 0, S: 0, I: 0, A: 0 };
          for (const s of siswa) {
            const status = data.status[s.id]?.[j.id];
            if (status) rekap[status]++;
          }
          const sub = j.pertemuan ? `${guru}. Hadir ${rekap.H} · Sakit ${rekap.S} · Izin ${rekap.I} · Alpa ${rekap.A}` : guru;
          return <BarisDaftar key={j.id} akhir={i === jadwal.length - 1} judul={judul} sub={sub}
            status={{ teks: `${teks}${bisaIsi ? " · Isi jadwal" : ""}`, warna: jenis === "ok" ? W.utamaTua : jenis === "abu" ? W.redup : W.kuning }} label={`${judul}, ${teks}, ${sub}`}
            onPress={bisaIsi ? () => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id } }) : undefined}
            kanan={bisaIsi ? <Ionicons name="chevron-forward" size={18} color={W.redup} /> : undefined} />;
        })}</KartuDaftar> : <Kartu><T redup>Tidak ada jadwal pada tanggal ini.</T></Kartu>}
      </View>

      <T redup ukuran={13} style={{ textAlign: "center" }}>Rekap bulanan Excel tersedia di portal web.</T>
      {tidakHadir.length > 0 && <View style={s.bagian}>
        <Judul kecil>{tidakHadir.length} siswa tidak hadir</Judul>
        <KartuDaftar>{tidakHadir.map((x, i) => <BarisTidakHadir key={x.id} s={x} akhir={i === tidakHadir.length - 1} />)}</KartuDaftar>
        <T ukuran={13} redup>Angka menunjukkan jam pelajaran.{jamKosong.length ? ` Jam ${rentang(jamKosong)} belum diisi.` : ""}</T>
      </View>}

      {sepekan.some(h => h.persen != null) && <View style={s.bagian}>
        <Judul kecil>Kehadiran 6 hari terakhir</Judul>
        <Kartu style={s.grafik}>{sepekan.map(h => {
          const pilih = h.tanggal === tanggal;
          return <Pressable key={h.tanggal} accessibilityRole="button" accessibilityState={{ selected: pilih }} onPress={() => setTanggal(h.tanggal)} style={s.batang}
            accessibilityLabel={`${formatTanggal(h.tanggal)}, ${h.persen == null ? "belum ada data" : `${h.persen}% hadir`}`}>
            <T ringkas berat={700} ukuran={13} style={{ color: pilih ? W.utama : W.teks }}>{h.persen == null ? "–" : `${h.persen}%`}</T>
            <View style={{ width: "100%", height: h.persen == null ? 3 : Math.max(4, h.persen * 0.7), borderRadius: 7, backgroundColor: h.persen == null ? W.garis : pilih ? W.utama : "#A9D6C2" }} />
            <T berat={pilih ? 700 : 500} ukuran={13} style={{ color: pilih ? W.utama : W.redup }}>{HARI[new Date(`${h.tanggal}T00:00:00Z`).getUTCDay()]}</T>
          </Pressable>;
        })}</Kartu>
      </View>}

      {siswa.length > 0 && <View style={s.bagian}><KartuDaftar>
        <BarisDaftar akhir={!semua} judul={`Semua siswa, ${siswa.length} orang`} sub={semua ? "Ketuk untuk menutup" : "Ketuk untuk melihat"} onPress={() => setSemua(!semua)}
          kanan={<Ionicons name={semua ? "chevron-up" : "chevron-down"} size={20} color={W.redup} />} />
        {semua && siswa.map((x, i) => <BarisDaftar key={x.id} akhir={i === siswa.length - 1} judul={x.nama} sub={ringkasan(x.jam)} kiri={<T ukuran={13} redup style={{ width: 22, textAlign: "center" }}>{i + 1}</T>} />)}
      </KartuDaftar></View>}
    </>}
  </Layar>;
}

const s = StyleSheet.create({
  ringkasan: { flexDirection: "row", alignItems: "center", gap: 7, padding: 10, borderRadius: 8, backgroundColor: W.utamaLatar, borderWidth: 1, borderColor: W.utamaMuda },
  bagian: { gap: 8, marginTop: 8 },
  tidakHadir: { paddingVertical: 12, gap: 8 },
  garis: { borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
  kotak: { flex: 1, height: 32, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  kosong: { borderWidth: 1.5, borderStyle: "dashed", borderColor: "#B9C8C1" },
  grafik: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  batang: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 5 },
});
