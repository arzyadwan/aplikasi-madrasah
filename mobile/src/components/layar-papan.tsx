import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { RUPA, TombolKartu } from "@/components/kartu";
import { Pesan, T, Tombol, W } from "@/components/ui";
import { Daftar, GeserTanggal, JudulBagian, Kepala, LayarBuku, Lembar, Lis, Ruang, Tanda, type IsiTanda } from "@/components/buku";
import { getar, Kerangka } from "@/components/v2";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { istirahatPelajaran, istirahatSekarang, teksIstirahat, type Istirahat } from "@/lib/istirahat";
import { aturBelumDiperiksa } from "@/lib/lencana";
import { useMuat, useSegarkan } from "@/lib/muat";
import { kodeMapel, singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type JadwalPapan, type KeadaanJadwal, type ResponsPantauan } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, tanggalDiZona, teksJam, tambahHari } from "@/lib/waktu";

const SEL: Record<KeadaanJadwal, { latar: string; teks: string; garis: string; label: string; tanda: Omit<IsiTanda, "teks"> }> = {
  TERISI: { latar: RUPA.isi.latar, teks: RUPA.isi.teks, garis: RUPA.isi.tepi, label: "Sudah diabsen", tanda: { nada: "baik", ikon: "checkmark-circle" } },
  LEWAT: { latar: W.emas, teks: W.emasTua, garis: W.emas, label: "Belum beres", tanda: { nada: "perhatian", ikon: "alert-circle" } },
  BERJALAN: { latar: W.putih, teks: W.teks, garis: W.utama, label: "Sedang belajar", tanda: { ikon: "ellipse-outline" } },
  NANTI: { latar: RUPA.nanti.latar, teks: RUPA.nanti.teks, garis: RUPA.nanti.tepi, label: "Nanti", tanda: { ikon: "time-outline" } },
};

/** Pelajaran yang berjalan saat istirahat pasti sedang terpotong istirahat itu. */
const labelSel = (k: KeadaanJadwal, jeda: Istirahat | null) => k === "BERJALAN" && jeda ? "Sedang istirahat" : SEL[k].label;
const LEGENDA: KeadaanJadwal[] = ["LEWAT", "TERISI", "BERJALAN", "NANTI"];

const statusUbin = (j: JadwalPapan) => j.pertemuan ? "isi" : j.statusGuru === "HADIR" ? "ajar" : "kosong";
const UBIN = {
  isi: { label: "Sudah diabsen", rupa: "isi" }, ajar: { label: "Sedang belajar", rupa: "kini" }, kosong: { label: "Belum ada gurunya", rupa: "tanpa-guru" },
} as const;

const MERAH = { latar: RUPA["tanpa-guru"].latar, teks: RUPA["tanpa-guru"].teks, garis: RUPA["tanpa-guru"].tepi };
/** Merah berarti sama di semua layar: jamnya berjalan, gurunya tidak ada. */
const tanpaGuru = (j: JadwalPapan) => j.keadaan === "BERJALAN" && statusUbin(j) === "kosong";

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
  // Hanya bila server juga bilang tidak ada jam yang berjalan, supaya judul dan papan tidak berbeda sebelum dimuat ulang
  const jeda = jamKini == null && sekarang && !p?.libur && papan.length ? istirahatSekarang(p?.istirahat, jamDiZona(zona, new Date())) : null;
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
    : jeda ? `Istirahat, lanjut ${jamTitik(jeda.selesai)}`
    : sekarang ? "Hari ini" : tanggal === tambahHari(hariIni, -1) ? "Kemarin" : labelTanggal;

  return <>
    <LayarBuku segarkan={muat} memuat={memuat} kepala={<Kepala akar judul={labelTanggal} sub={jumlahDatang || undefined}
      kanan={<GeserTanggal tanggal={tanggal} maks={hariIni} onUbah={ubahTanggal} />} />}>
      <View style={{ paddingHorizontal: 14, paddingTop: 4 }}>
        {kecil !== labelTanggal && <T redup berat={600} ukuran={15}>{kecil}</T>}
        <T accessibilityRole="header" berat={800} ukuran={23} style={{ letterSpacing: -0.5, lineHeight: 29, color: kosong.length ? W.merah : W.teks }}>{judul}</T>
        {!!p?.libur && <T redup ukuran={15}>{p.libur}</T>}
      </View>
      {!!berjalan.length && <View style={s.ubin}>{berjalan.map(j => {
        const status = statusUbin(j), r = RUPA[UBIN[status].rupa], dipilih = terpilih?.id === j.id;
        return <Pressable key={j.id} accessibilityRole="button" accessibilityState={{ selected: dipilih }} accessibilityLabel={`${j.kelas.nama}, ${UBIN[status].label}`}
          onPress={() => { getar(); setPilihan(j.id); }} style={[s.ubinTombol, { backgroundColor: r.latar, borderColor: r.tepi }]}>
          <T ringkas berat={800} ukuran={17} style={{ color: r.teks }}>{j.kelas.nama}</T>
          <T numberOfLines={2} ukuran={13.5} style={{ color: r.redup, lineHeight: 17 }}>{singkatMapel(namaMapel(j))}</T>
          {dipilih && <View style={[s.tunjuk, { backgroundColor: r.teks }]} />}
        </Pressable>;
      })}</View>}
      {terpilih && <View style={s.rincian}>
        <View style={{ flex: 1 }}>
          <T berat={700} ukuran={16}>{terpilih.kelas.nama}, {(terpilih.pertemuan?.namaGuru ?? terpilih.guru.nama).split(",")[0]}</T>
          <T redup ukuran={15}>{sebabUbin(terpilih)}</T>
        </View>
        {bisaIsi && statusUbin(terpilih) === "kosong" && <TombolKartu judul="Gantikan" onPress={() => gantikan(terpilih.id)} />}
      </View>}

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

        <JudulBagian>Kehadiran</JudulBagian>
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
          <Papan kelas={p.perKelas} papan={papan} jamKe={p.jamKe ?? []} istirahat={p.istirahat ?? []} jeda={jeda} jamKini={jamKini ?? null} terpilih={kotak}
            onPilih={id => { getar(); setKotak(id); }} />
          <View style={s.legenda}>{papan.some(tanpaGuru) && <T ukuran={13} style={[s.keterangan, { backgroundColor: MERAH.latar, borderColor: MERAH.garis, color: MERAH.teks }]}>{UBIN.kosong.label}</T>}{LEGENDA.map(k => <T key={k} ukuran={13}
            style={[s.keterangan, { backgroundColor: SEL[k].latar, borderColor: SEL[k].garis, color: SEL[k].teks }]}>{labelSel(k, jeda)}</T>)}</View>
          {!!p.istirahat?.length && <T redup ukuran={13.5} style={{ paddingTop: 10 }}>{`Celah: istirahat ${p.istirahat.map(r => `${jamTitik(r.mulai)}\u2013${jamTitik(r.selesai)}`).join(" dan ")}`}</T>}
        </View>}
        {!p.papan && <Ruang><Pesan jenis="info" teks="Papan jam belum tersedia di server ini. Perbarui server lebih dulu." /></Ruang>}
      </>}
      {memuat && !p && <Ruang><Kerangka baris={5} /></Ruang>}
      {galat && <Ruang><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></Ruang>}
    </LayarBuku>
    {rincian && <Lembar buka onTutup={() => setKotak(undefined)} judul={`${rincian.kelas.nama}, ${namaMapel(rincian)}`}>
      <Rincian j={rincian} jeda={jeda} istirahat={p?.istirahat} hariIni={sekarang} bisaIsi={bisaIsi}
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

/** Lebar celah istirahat di papan, di luar jarak antarkotak */
const CELAH = 10, JARAK = 4;

function Papan({ kelas, papan, jamKe, istirahat, jeda, jamKini, terpilih, onPilih }: {
  kelas: { id: string; nama: string }[]; papan: JadwalPapan[]; jamKe: number[]; istirahat: Istirahat[]; jeda: Istirahat | null; jamKini: number | null; terpilih?: string; onPilih: (id: string) => void;
}) {
  // Istirahat di ujung kotak menjadi celah; yang di tengah pelajaran ikut dilewati kotaknya
  const celah = (jam: number) => istirahat.some(r => r.setelah === jam) && jam !== jamKe.at(-1) ? { marginRight: CELAH } : null;
  return <View>
    <View style={[s.baris, { minHeight: 30 }]}>
      <View style={s.kelas} />
      {jamKe.map(jam => <View key={jam} style={[s.jam, celah(jam), jam === jamKini && { backgroundColor: W.utamaTua }]}>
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
          if (!j) return <View key={jam} style={[{ flex: 1 }, celah(jam)]} />;
          if (j.jamMulai !== jam) return null; // sudah digambar selebar jamnya
          const lebar = jamKe.filter(x => x >= j.jamMulai && x <= j.jamSelesai).length;
          const lewat = istirahat.filter(r => j.jamMulai <= r.setelah && r.setelah < j.jamSelesai).length;
          const kosong = tanpaGuru(j), warna = kosong ? MERAH : SEL[j.keadaan];
          return <Pressable key={j.id} accessibilityRole="button" accessibilityState={{ selected: j.id === terpilih }}
            accessibilityLabel={`${k.nama}, ${namaMapel(j)}, jam ${teksJam(j.jamMulai, j.jamSelesai)}, ${kosong ? UBIN.kosong.label : labelSel(j.keadaan, jeda)}`} onPress={() => onPilih(j.id)}
            style={[s.sel, celah(j.jamSelesai), { flexGrow: lebar, flexShrink: 1, flexBasis: (lebar - 1) * JARAK + lewat * CELAH, backgroundColor: warna.latar, borderColor: j.id === terpilih ? W.teks : warna.garis }]}>
            <T ringkas berat={700} ukuran={12} style={{ color: warna.teks }}>{kodeMapel(namaMapel(j), lebar > 1)}</T>
          </Pressable>;
        })}
      </View>;
    })}
  </View>;
}

function Rincian({ j, jeda, istirahat, hariIni, bisaIsi, onGantikan, onCatatan }: { j: JadwalPapan; /** Istirahat yang sedang berlangsung */ jeda: Istirahat | null; istirahat?: Istirahat[]; hariIni: boolean; bisaIsi: boolean; onGantikan: () => void; onCatatan: () => void }) {
  const r = j.pertemuan?.rekap;
  const tidakHadir = r ? r.S + r.I + r.A : 0;
  const penjelasan = j.pertemuan && r
    ? `${r.H} siswa hadir${tidakHadir ? `, ${tidakHadir} tidak hadir` : ""}. ${j.pertemuan.pengganti ? `Diisi pengganti, ${j.pertemuan.namaGuru.split(",")[0]}. ` : ""}${j.pertemuan.diperiksa ? "Catatannya sudah diperiksa." : "Catatannya belum diperiksa."}`
    : j.statusGuru && j.statusGuru !== "HADIR" ? `Guru ${LABEL_STATUS_GURU[j.statusGuru].toLowerCase()} ${hariIni ? "hari ini" : "hari itu"}${j.keteranganGuru ? `: ${j.keteranganGuru}` : ""}.`
    : j.keadaan === "NANTI" ? "Belum waktunya."
    : j.statusGuru === "HADIR" ? "Gurunya hadir, tetapi absen siswa belum dikirim." : hariIni ? "Gurunya belum absen." : "Gurunya tidak absen.";
  const selingan = istirahatPelajaran(j.waktu, istirahat);
  return <>
    {tanpaGuru(j) ? <Tanda nada="salah" ikon="alert-circle" teks={UBIN.kosong.label} /> : <Tanda {...SEL[j.keadaan].tanda} teks={j.keadaan === "BERJALAN" && jeda ? `Istirahat, lanjut ${jamTitik(jeda.selesai)}` : SEL[j.keadaan].label} />}
    <T ukuran={15}>{j.guru.nama.split(",")[0]}{namaMapel(j) === j.mapel.nama ? "" : ` (${singkatMapel(j.mapel.nama)})`}, jam {teksJam(j.jamMulai, j.jamSelesai)} ({[j.waktu.replace(/:/g, "."), ...selingan.map(r => teksIstirahat(r).toLowerCase())].join(", ")})</T>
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
  ubin: { flexDirection: "row", flexWrap: "wrap", gap: 5, paddingHorizontal: 14, paddingTop: 12 },
  ubinTombol: { flexGrow: 1, flexBasis: "30%", maxWidth: "33%", minHeight: 62, borderRadius: 5, borderWidth: 3, paddingHorizontal: 9, paddingTop: 5, paddingBottom: 8, justifyContent: "center" },
  tunjuk: { position: "absolute", left: 9, right: 9, bottom: 3, height: 3, borderRadius: 2 },
  rincian: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 14, marginTop: 12, minHeight: 50 },
  anak: { paddingLeft: 48 },
  papan: { paddingHorizontal: 14, paddingTop: 4, paddingBottom: 24 },
  baris: { flexDirection: "row", alignItems: "center", gap: JARAK, marginBottom: 4 },
  kelas: { width: 46 },
  jam: { flex: 1, height: 26, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  garisGanda: { height: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#8FA89D", marginBottom: 5 },
  sel: { minWidth: 0, height: 44, borderRadius: 4, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  legenda: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingTop: 8 },
  keterangan: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: 4, borderWidth: 1 },
});
