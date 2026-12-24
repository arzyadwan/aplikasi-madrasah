import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Pesan, T, TiraiStatus, Tombol, W } from "@/components/ui";
import { Daftar, GeserTanggal, HeroTugas, JudulBagian, LayarBuku, Lembar, Lis, Ruang, Tanda, type IsiTanda } from "@/components/buku";
import { getar, Kerangka } from "@/components/v2";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { aturBelumDiperiksa } from "@/lib/lencana";
import { useMuat, useSegarkan } from "@/lib/muat";
import { kodeMapel, singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type JadwalPapan, type KeadaanJadwal, type ResponsPantauan } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, tanggalDiZona, teksJam, tambahHari } from "@/lib/waktu";

const SEL: Record<KeadaanJadwal, { latar: string; teks: string; garis: string; label: string; tanda: Omit<IsiTanda, "teks"> }> = {
  TERISI: { latar: "#CBEBDC", teks: W.utama, garis: "#CBEBDC", label: "Sudah diabsen", tanda: { nada: "baik", ikon: "checkmark-circle" } },
  LEWAT: { latar: W.emas, teks: W.emasTua, garis: W.emas, label: "Belum beres", tanda: { nada: "perhatian", ikon: "alert-circle" } },
  BERJALAN: { latar: W.putih, teks: "#5E3B00", garis: W.emas, label: "Sedang belajar", tanda: { ikon: "ellipse-outline" } },
  NANTI: { latar: "#E9EEEB", teks: "#4C5E57", garis: "#E9EEEB", label: "Nanti", tanda: { ikon: "time-outline" } },
};
const LEGENDA: [KeadaanJadwal, string][] = [["LEWAT", "Belum beres"], ["TERISI", "Sudah diabsen"], ["BERJALAN", "Sedang belajar"], ["NANTI", "Nanti"]];

const statusUbin = (j: JadwalPapan) => j.pertemuan ? "isi" : j.statusGuru === "HADIR" ? "ajar" : "kosong";
const UBIN = {
  isi: { ikon: "checkmark-circle", label: "Sudah diabsen", latar: "#2B7A62" },
  ajar: { ikon: "ellipse-outline", label: "Sedang belajar", latar: "#17694F" },
  kosong: { ikon: "alert-circle", label: "Belum ada gurunya", latar: W.emas },
} as const;

function gantikan(id: string) {
  router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: id } });
}

export function LayarPapan({ beranda = true }: { beranda?: boolean }) {
  const { pengguna, zona } = useSaya();
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(hariIni);
  const [pilihan, setPilihan] = useState<string>();
  const [kotak, setKotak] = useState<string>();
  const [buka, setBuka] = useState<"lewat" | "siswa">();
  const { data: p, galat, memuat, muat } = useMuat<ResponsPantauan>(`/api/m/pantauan?tanggal=${tanggal}`);
  useSegarkan(muat);

  const sekarang = tanggal === hariIni;
  const belumDiperiksa = p?.jadwal.belumDiperiksaSemua ?? (sekarang ? p?.jadwal.belumDiperiksa : undefined);
  useEffect(() => { if (belumDiperiksa != null) aturBelumDiperiksa(belumDiperiksa); }, [belumDiperiksa]);

  const keTab = (pathname: "/jurnal" | "/kehadiran-guru", catatan = "") => router.navigate({ pathname, params: { tanggal, catatan, akun: pengguna.id, buka: String(Date.now()) } });
  const ubahTanggal = (t: string) => { setTanggal(t); setPilihan(undefined); setKotak(undefined); setBuka(undefined); };
  const papan = p?.papan ?? [];
  const jamKini = sekarang && !p?.libur ? p?.jamKini : null;
  const berjalan = jamKini == null ? [] : papan.filter(j => j.jamMulai <= jamKini && j.jamSelesai >= jamKini);
  const kosong = berjalan.filter(j => statusUbin(j) === "kosong");
  const terpilih = berjalan.find(j => j.id === pilihan) ?? kosong[0] ?? berjalan[0];
  const rincian = papan.find(j => j.id === kotak);
  const lewat = p?.belumJurnal.filter(j => !sekarang || j.lewat) ?? [];
  const tidakMasuk = p?.perKelas.flatMap(k => k.tidakHadir.map(x => ({ ...x, kelas: k.nama }))) ?? [];
  const terlambat = p?.belumAbsen.filter(g => g.berjadwal && g.sudahMulai).length ?? 0;
  const bisaIsi = pengguna.peran === "KEPALA" && sekarang;
  const belum = p ? p.jadwal.total - p.jadwal.terisi : 0;
  const jumlahDatang = p ? `${p.guru.hadir} dari ${p.guru.total} pegawai datang` : "";
  const judul = !p ? beranda ? "Pantauan" : "Semua kelas"
    : p.libur ? "Libur"
    : !sekarang ? belum ? `${belum} pelajaran tidak diabsen` : "Semua pelajaran diabsen"
    : jamKini != null && p.papan ? kosong.length ? `${kosong.length} kelas belum ada gurunya` : "Semua kelas ada gurunya"
    : !p.jadwal.total ? "Tidak ada jadwal"
    : !belum ? "Semua pelajaran sudah diabsen"
    : lewat.length || p.jadwal.terisi || papan.some(j => j.keadaan !== "NANTI")
      ? `${belum} pelajaran belum diabsen` : "Pelajaran belum dimulai";
  const labelTanggal = formatTanggal(tanggal).replace(/ \d{4}$/, "");
  const kecil = jamKini != null ? `Sekarang, jam ke-${jamKini}`
    : sekarang ? "Hari ini" : tanggal === tambahHari(hariIni, -1) ? "Kemarin" : labelTanggal;

  return <>
    <LayarBuku segarkan={muat} memuat={memuat}>
      <HeroTugas tanggal={labelTanggal} kecil={kecil} besar={judul} kata
        kanan={<GeserTanggal tanggal={tanggal} maks={hariIni} onUbah={ubahTanggal} />}
        ket={p?.libur || (!sekarang && p ? `${jumlahDatang}.` : undefined)}>
        {!!berjalan.length && <View style={s.ubin}>
          {berjalan.map(j => {
            const status = statusUbin(j);
            const ubin = UBIN[status];
            const dipilih = terpilih?.id === j.id;
            const warna = status === "kosong" ? W.emasTua : W.putih;
            return <Pressable key={j.id} accessibilityRole="button" accessibilityState={{ selected: dipilih }}
              accessibilityLabel={`${j.kelas.nama}, ${ubin.label}`} onPress={() => { getar(); setPilihan(j.id); }}
              style={[s.ubinTombol, { backgroundColor: ubin.latar, borderColor: dipilih ? W.putih : "transparent" }]}>
              <T berat={700} ukuran={16} style={{ color: warna }}>{j.kelas.nama}</T>
              <Ionicons name={ubin.ikon} size={17} color={warna} />
            </Pressable>;
          })}
        </View>}
        {terpilih && <View style={s.rincian}>
          <View style={{ flex: 1 }}>
            <T berat={700} ukuran={16} style={{ color: W.putih }}>{namaMapel(terpilih)}, {(terpilih.pertemuan?.namaGuru ?? terpilih.guru.nama).split(",")[0]}</T>
            <T ukuran={15} style={{ color: "#DCEFE7" }}>{sebabUbin(terpilih)}</T>
          </View>
          {bisaIsi && statusUbin(terpilih) === "kosong" && <Pressable accessibilityRole="button" onPress={() => gantikan(terpilih.id)} style={s.ganti}>
            <T berat={800} style={{ color: W.utamaTua }}>Gantikan</T>
          </Pressable>}
        </View>}
      </HeroTugas>

      {p && <>
        <JudulBagian>Perlu Anda lihat</JudulBagian>
        <Daftar>
          {!!terlambat && <BarisHitung jumlah={terlambat} perhatian judul="Pegawai belum datang" onPress={() => keTab("/kehadiran-guru")} />}
          {!!lewat.length && <BarisHitung jumlah={lewat.length} perhatian judul={sekarang ? "Pelajaran terlewat, belum diabsen" : "Pelajaran tidak diabsen"}
            terbuka={buka === "lewat"} onPress={() => setBuka(buka === "lewat" ? undefined : "lewat")} />}
          {buka === "lewat" && lewat.map(j => <View key={j.id} style={s.anak}>
            <Lis judul={`${j.kelas.nama}, ${j.mapel.nama}`}
              tanda={[{ teks: `Jam ke-${teksJam(j.jamMulai, j.jamSelesai)}, ${j.guru.nama.split(",")[0]}` }]}
              onPress={bisaIsi ? () => gantikan(j.id) : undefined} />
          </View>)}
          {!!belumDiperiksa && <BarisHitung jumlah={belumDiperiksa} judul="Jurnal menunggu diperiksa" onPress={() => keTab("/jurnal")} />}
          {!terlambat && !lewat.length && !belumDiperiksa && <Ruang><T redup>Tidak ada yang perlu ditindaklanjuti.</T></Ruang>}
        </Daftar>

        <JudulBagian kanan={jumlahDatang}>Kehadiran</JudulBagian>
        <Daftar>
          <BarisHitung jumlah={tidakMasuk.length} judul={p.siswa.persenHadir == null ? "Kehadiran siswa belum ada" : "Siswa tidak masuk"}
            terbuka={tidakMasuk.length ? buka === "siswa" : undefined}
            onPress={tidakMasuk.length ? () => setBuka(buka === "siswa" ? undefined : "siswa") : undefined} />
          {buka === "siswa" && tidakMasuk.map((x, i) => <View key={i} style={s.anak}>
            <Lis judul={`${x.nama}, ${x.kelas}`} tanda={[{ teks: ringkasStatus(x.status) }]} />
          </View>)}
          <BarisHitung jumlah={p.guru.luarRadius} judul="Pegawai absen dari luar madrasah" onPress={() => keTab("/kehadiran-guru")} />
          {bisaIsi && <KehadiranAnda />}
        </Daftar>

        <JudulBagian kanan={`${p.jadwal.terisi} dari ${p.jadwal.total} sudah diabsen`}>Jadwal semua kelas</JudulBagian>
        {papan.length > 0 && <View style={s.papan}>
          <Papan kelas={p.perKelas} papan={papan} jamKe={p.jamKe ?? []} jamKini={jamKini ?? null} terpilih={kotak}
            onPilih={id => { getar(); setKotak(id); }} />
          <View style={s.legenda}>{LEGENDA.map(([k, teks]) => <T key={k} ukuran={13}
            style={[s.keterangan, { backgroundColor: SEL[k].latar, borderColor: SEL[k].garis, color: SEL[k].teks }]}>{teks}</T>)}</View>
        </View>}
        {!p.papan && <Ruang><Pesan jenis="info" teks="Papan jam belum tersedia di server ini. Perbarui server lebih dulu." /></Ruang>}
      </>}
      {memuat && !p && <Ruang><Kerangka baris={5} /></Ruang>}
      {galat && <Ruang><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></Ruang>}
    </LayarBuku>
    <TiraiStatus />
    {rincian && <Lembar buka onTutup={() => setKotak(undefined)} judul={`${rincian.kelas.nama}, ${namaMapel(rincian)}`}>
      <Rincian j={rincian} hariIni={sekarang} bisaIsi={bisaIsi}
        onCatatan={() => { setKotak(undefined); keTab("/jurnal", rincian.pertemuan?.id); }}
        onGantikan={() => { setKotak(undefined); gantikan(rincian.id); }} />
    </Lembar>}
  </>;
}

function sebabUbin(j: JadwalPapan) {
  if (j.pertemuan) return "Siswa sudah diabsen";
  if (j.statusGuru === "HADIR") return "Guru ada, siswa belum diabsen";
  if (j.statusGuru) return LABEL_STATUS_GURU[j.statusGuru] + (j.keteranganGuru ? `: ${j.keteranganGuru}` : "");
  return "Belum absen datang";
}

function BarisHitung({ jumlah, judul, perhatian, terbuka, onPress }: {
  jumlah: number; judul: string; perhatian?: boolean; terbuka?: boolean; onPress?: () => void;
}) {
  return <Lis judul={judul} label={`${jumlah}, ${judul}`} terbuka={terbuka} onPress={onPress}
    kiri={<T berat={800} ukuran={27} style={{ minWidth: 36, color: perhatian ? W.kuning : W.teks }}>{jumlah}</T>} />;
}

const NAMA_STATUS: Record<string, string> = { S: "sakit", I: "izin", A: "alpa" };
/** ["S (jam 1)", "S (jam 3)"] -> "sakit (jam 1, 3)" */
function ringkasStatus(status: string[]) {
  const jam = new Map<string, string[]>();
  for (const x of status) {
    const cocok = x.match(/^([SIA]) \(jam (\d+)\)$/);
    if (!cocok) return status.join(", ");
    jam.set(cocok[1], [...(jam.get(cocok[1]) ?? []), cocok[2]]);
  }
  return [...jam].map(([k, v]) => `${NAMA_STATUS[k]} (jam ${v.join(", ")})`).join(", ");
}

/** Yang benar-benar diajarkan: guru pengganti membawa mapelnya sendiri. */
const namaMapel = (j: JadwalPapan) => (j.pertemuan?.mapel ?? j.mapel).nama;

function Papan({ kelas, papan, jamKe, jamKini, terpilih, onPilih }: {
  kelas: { id: string; nama: string }[]; papan: JadwalPapan[]; jamKe: number[]; jamKini: number | null; terpilih?: string; onPilih: (id: string) => void;
}) {
  return <View>
    <View style={[s.baris, { minHeight: 30 }]}>
      <View style={s.kelas} />
      {jamKe.map(jam => <View key={jam} style={[s.jam, jam === jamKini && { backgroundColor: W.utamaTua }]}>
        <T berat={700} ukuran={13} style={{ color: jam === jamKini ? W.putih : W.redup }}>{jam}</T>
      </View>)}
    </View>
    <View style={s.garisGanda} />
    {kelas.map(k => {
      const milik = papan.filter(j => j.kelas.id === k.id);
      return <View key={k.id} style={s.baris}>
        <View style={s.kelas}><T ringkas berat={700} ukuran={13}>{k.nama}</T></View>
        {jamKe.map(jam => {
          const j = milik.find(x => x.jamMulai <= jam && x.jamSelesai >= jam);
          if (!j) return <View key={jam} style={{ flex: 1 }} />;
          if (j.jamMulai !== jam) return null; // sudah digambar selebar jamnya
          const lebar = jamKe.filter(x => x >= j.jamMulai && x <= j.jamSelesai).length;
          const warna = SEL[j.keadaan];
          return <Pressable key={j.id} accessibilityRole="button" accessibilityState={{ selected: j.id === terpilih }}
            accessibilityLabel={`${k.nama}, ${namaMapel(j)}, jam ${teksJam(j.jamMulai, j.jamSelesai)}, ${warna.label}`} onPress={() => onPilih(j.id)}
            style={[s.sel, { flex: lebar, backgroundColor: warna.latar, borderColor: j.id === terpilih ? W.teks : warna.garis }]}>
            <T ringkas berat={700} ukuran={12} style={{ color: warna.teks }}>{kodeMapel(namaMapel(j), lebar > 1)}</T>
          </Pressable>;
        })}
      </View>;
    })}
  </View>;
}

function Rincian({ j, hariIni, bisaIsi, onGantikan, onCatatan }: { j: JadwalPapan; hariIni: boolean; bisaIsi: boolean; onGantikan: () => void; onCatatan: () => void }) {
  const r = j.pertemuan?.rekap;
  const tidakHadir = r ? r.S + r.I + r.A : 0;
  const penjelasan = j.pertemuan && r
    ? `${r.H} siswa hadir${tidakHadir ? `, ${tidakHadir} tidak hadir` : ""}. ${j.pertemuan.pengganti ? `Diisi pengganti, ${j.pertemuan.namaGuru.split(",")[0]}. ` : ""}${j.pertemuan.diperiksa ? "Catatannya sudah diperiksa." : "Catatannya belum diperiksa."}`
    : j.statusGuru && j.statusGuru !== "HADIR" ? `Guru ${LABEL_STATUS_GURU[j.statusGuru].toLowerCase()} ${hariIni ? "hari ini" : "hari itu"}${j.keteranganGuru ? `: ${j.keteranganGuru}` : ""}.`
    : j.keadaan === "NANTI" ? "Belum waktunya."
    : j.statusGuru === "HADIR" ? "Gurunya hadir, tetapi absen siswa belum dikirim." : hariIni ? "Gurunya belum absen." : "Gurunya tidak absen.";
  return <>
    <Tanda {...SEL[j.keadaan].tanda} teks={SEL[j.keadaan].label} />
    <T ukuran={15}>{j.guru.nama.split(",")[0]}{namaMapel(j) === j.mapel.nama ? "" : ` (${singkatMapel(j.mapel.nama)})`}, jam {teksJam(j.jamMulai, j.jamSelesai)} ({j.waktu.replace(/:/g, ".")})</T>
    <T redup>{penjelasan}</T>
    <View style={{ height: 2 }} />
    {j.pertemuan ? <Tombol jenis="garis" judul="Baca jurnalnya" onPress={onCatatan} />
      : bisaIsi && j.keadaan !== "NANTI" ? <Tombol judul="Gantikan" onPress={onGantikan} /> : null}
  </>;
}

function KehadiranAnda() {
  const { zona } = useSaya();
  const hariIni = tanggalDiZona(zona);
  const { data, muat } = useHariIni();
  useSegarkan(muat);
  const bukti = useBuktiAbsen();
  const antre = useAntrean().find(x => x.path === "/api/absen-guru" && x.body.tanggal === hariIni);
  const absen = data?.data.tanggal === hariIni ? data.absenSaya : null;
  const libur = data?.data.tanggal === hariIni ? data.data.libur : null;
  const tanda: IsiTanda = absen ? { teks: `${LABEL_STATUS_GURU[absen.status]}, ${jamTitik(jamDiZona(zona, absen.waktuMasuk))}`, nada: "baik" }
    : antre ? { teks: antre.galat ? "Absen ditolak, ketuk untuk memperbaiki" : "Terkirim sendiri saat ada sinyal", nada: antre.galat ? "salah" : "perhatian" }
    : bukti === hariIni ? { teks: "Sudah terkirim", nada: "baik" }
    : libur ? { teks: "Hari ini libur. Ketuk untuk absen jika Anda datang." }
    : { teks: "Belum absen, ketuk untuk absen", nada: "perhatian" };
  const lokasi = absen && (absen.jarakMeter != null ? `${absen.jarakMeter} meter dari madrasah` : absen.keterangan);
  return <Lis ikon={absen || bukti === hariIni ? "checkmark-circle" : "camera"} judul="Absen datang Anda"
    tanda={[tanda, lokasi ? { teks: lokasi } : null]} onPress={() => router.push("/absen")} />;
}

const s = StyleSheet.create({
  ubin: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingTop: 16 },
  ubinTombol: { flexGrow: 1, flexBasis: "30%", maxWidth: "32%", minHeight: 50, borderRadius: 13, borderWidth: 2.5, paddingHorizontal: 11, gap: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rincian: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 14, minHeight: 50 },
  ganti: { minHeight: 48, paddingHorizontal: 18, borderRadius: 13, backgroundColor: W.putih, justifyContent: "center" },
  anak: { paddingLeft: 48 },
  papan: { paddingHorizontal: 14, paddingTop: 4, paddingBottom: 24 },
  baris: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 4 },
  kelas: { width: 46 },
  jam: { flex: 1, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  garisGanda: { height: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#8FA89D", marginBottom: 5 },
  sel: { minWidth: 0, height: 44, borderRadius: 8, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  legenda: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingTop: 8 },
  keterangan: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: 7, borderWidth: 1 },
});
