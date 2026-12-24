import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";
import { StatusSinkron } from "./status-sinkron";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ket, type JenisKet } from "@/components/jam";
import { Judul, Kartu, Layar, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, getar, KartuDaftar, Kerangka } from "@/components/v2";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { aturBelumDiperiksa } from "@/lib/lencana";
import { useMuat, useSegarkan } from "@/lib/muat";
import { kodeMapel, singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type JadwalPapan, type KeadaanJadwal, type ResponsPantauan } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, tanggalDiZona, teksJam } from "@/lib/waktu";

const SEL: Record<KeadaanJadwal, { latar: string; teks: string; garis: string; ket: JenisKet; label: string }> = {
  TERISI: { latar: "#CBEBDC", teks: W.utama, garis: "#CBEBDC", ket: "ok", label: "Sudah diisi" },
  LEWAT: { latar: W.merah, teks: W.putih, garis: W.merah, ket: "merah", label: "Belum diisi" },
  BERJALAN: { latar: W.putih, teks: "#5E3B00", garis: W.emas, ket: "emas", label: "Sedang berjalan" },
  NANTI: { latar: "#E9EEEB", teks: "#4C5E57", garis: "#E9EEEB", ket: "abu", label: "Nanti" },
};
const LEGENDA: [KeadaanJadwal, string][] = [["LEWAT", "Lewat, belum diisi"], ["TERISI", "Sudah diisi"], ["BERJALAN", "Sedang berjalan"], ["NANTI", "Nanti"]];

/** Papan kelas x jam untuk kepala madrasah dan operator. */
export function LayarPapan({ beranda = true }: { beranda?: boolean }) {
  const { pengguna, zona } = useSaya();
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(hariIni);
  const [pilihTanggal, setPilihTanggal] = useState(false);
  // undefined: belum memilih, jadi kotak merah pertama yang dibuka; null: sengaja ditutup
  const [pilihan, setPilihan] = useState<string | null | undefined>();
  const [bukaSiswa, setBukaSiswa] = useState(false);
  const { data: p, galat, memuat, muat } = useMuat<ResponsPantauan>(`/api/m/pantauan?tanggal=${tanggal}`);
  useSegarkan(muat);

  // Server lama hanya menghitung tanggal yang dilihat
  const belumDiperiksa = p?.jadwal.belumDiperiksaSemua ?? (tanggal === hariIni ? p?.jadwal.belumDiperiksa : undefined);
  useEffect(() => { if (belumDiperiksa != null) aturBelumDiperiksa(belumDiperiksa); }, [belumDiperiksa]);

  const keTab = (pathname: "/jurnal" | "/kehadiran-guru", catatan = "") => router.navigate({ pathname, params: { tanggal, catatan, akun: pengguna.id, buka: String(Date.now()) } });
  const ubahTanggal = (t: string) => { setTanggal(t); setPilihan(undefined); setBukaSiswa(false); };
  const papan = p?.papan ?? [];
  const terpilih = papan.find(j => j.id === (pilihan === undefined ? papan.find(x => x.keadaan === "LEWAT")?.id : pilihan));
  const lewat = p?.belumJurnal.filter(j => j.lewat).length ?? 0;
  const tidakMasuk = p?.perKelas.flatMap(k => k.tidakHadir.map(x => ({ ...x, kelas: k.nama }))) ?? [];
  const terlambat = p?.belumAbsen.filter(g => g.berjadwal && g.sudahMulai).length ?? 0;
  const sekarang = tanggal === hariIni;
  const absenAnda = pengguna.peran === "KEPALA" && sekarang;
  const judul = !p ? "Pantauan" : p.libur ? `Hari libur: ${p.libur}` : !p.jadwal.total ? "Tidak ada jadwal" : lewat ? `${lewat} pelajaran lewat belum diisi absennya`
    : p.jadwal.terisi === p.jadwal.total ? "Semua pelajaran sudah diisi" : p.jadwal.terisi ? "Semua yang lewat sudah diisi" : "Pelajaran belum dimulai";

  return <Layar segarkan={muat} memuat={memuat}>
    <View style={s.hero}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          {beranda && <><T accessibilityRole="header" berat={800} ukuran={20}>{NAMA_APLIKASI}</T><T redup ukuran={12}>{NAMA_SEKOLAH}</T></>}
          <Pressable accessibilityRole="button" accessibilityLabel={`Ganti tanggal, ${formatTanggal(tanggal)}`} accessibilityState={{ expanded: pilihTanggal }}
            onPress={() => setPilihTanggal(!pilihTanggal)} style={s.tanggal}>
            <T ukuran={14} redup>{formatTanggal(tanggal).replace(/ \d{4}$/, "")}{sekarang && p?.jamKini ? `, jam ke-${p.jamKini}` : ""}</T>
            <Ionicons name={pilihTanggal ? "chevron-up" : "chevron-down"} size={18} color={W.redup} />
          </Pressable>
          <T accessibilityRole="header" berat={800} ukuran={beranda ? 15 : 26}>Pantauan</T>
          {p && <T redup ukuran={14}>{judul}</T>}
        </View>
        {beranda && <Pressable accessibilityRole="button" accessibilityLabel="Buka akun" hitSlop={4} onPress={() => router.navigate("/akun")} style={s.akun}>
          <Ionicons name="person-circle-outline" size={23} color={W.teks} />
        </Pressable>}
      </View>
      {pilihTanggal && <NavTanggal tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={ubahTanggal} />}
    </View>

    {beranda && <StatusSinkron kartu />}

    {beranda && p && <T tebal ukuran={12}>PRIORITAS TINDAK LANJUT</T>}
    {p && <KartuDaftar>
      <BarisDaftar judul={belumDiperiksa ? `${belumDiperiksa} jurnal perlu diperiksa` : "Periksa jurnal"} sub={belumDiperiksa ? "Dari semua tanggal" : "Tidak ada jurnal yang menunggu pemeriksaan"}
        onPress={() => keTab("/jurnal")} kanan={<Ionicons name="chevron-forward" size={20} color={W.redup} />} />
      <BarisDaftar akhir judul={beranda && p.guru.luarRadius ? `${p.guru.luarRadius} pegawai di luar radius` : "Kehadiran pegawai"} sub={`${p.guru.sudahAbsen} dari ${p.guru.total} guru sudah absen`}
        status={terlambat ? { warna: W.merah, teks: sekarang ? `${terlambat} belum absen, padahal sudah jam mengajar` : `${terlambat} tidak absen, padahal ada jadwal` } : undefined}
        onPress={() => keTab("/kehadiran-guru")} kanan={<Ionicons name="chevron-forward" size={20} color={W.redup} />} />
    </KartuDaftar>}

    {beranda && p && <>
      <T tebal ukuran={12}>RINGKASAN KEHADIRAN</T>
      <Kartu style={{ flexDirection: "row", paddingHorizontal: 8 }}>
        {[[p.guru.hadir, "Pegawai hadir"], [p.guru.sudahAbsen - p.guru.hadir, "Status lain"], [p.siswa.persenHadir == null ? "—" : `${p.siswa.persenHadir}%`, "Kehadiran siswa"]].map(([nilai, label]) =>
          <View key={label} style={{ flex: 1, alignItems: "center", gap: 4 }}>
            <T berat={800} ukuran={22}>{nilai}</T><T ukuran={12} redup style={{ textAlign: "center" }}>{label}</T>
          </View>)}
      </Kartu>
    </>}

    {papan.length > 0 && <Kartu style={s.papan}>
      <View><Judul kecil>Jadwal per kelas</Judul><T redup ukuran={13}>{p!.jadwal.terisi} dari {p!.jadwal.total} pelajaran sudah diisi</T></View>
      <Papan kelas={p!.perKelas} papan={papan} jamKe={p!.jamKe ?? []} jamKini={sekarang ? p!.jamKini ?? null : null} terpilih={terpilih?.id}
        onPilih={id => { getar(); setPilihan(id); }} />
      <View style={s.legenda}>{LEGENDA.map(([k, teks]) => <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 2, backgroundColor: SEL[k].latar, borderColor: k === "NANTI" ? "#C5D1CB" : SEL[k].garis }} />
        <T ukuran={13} redup>{teks}</T>
      </View>)}</View>
    </Kartu>}
    {terpilih && <Rincian j={terpilih} hariIni={sekarang} bisaIsi={sekarang && pengguna.peran === "KEPALA"} onTutup={() => setPilihan(null)}
      onCatatan={() => keTab("/jurnal", terpilih.pertemuan?.id)} />}

    {memuat && !p && <Kerangka baris={5} />}
    {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
    {p && !p.papan && <Pesan jenis="info" teks="Papan jam belum tersedia di server ini. Perbarui server lebih dulu." />}

    {p && <View style={{ gap: 8, marginTop: 8 }}>
      <Judul kecil>{absenAnda ? "Siswa dan absen Anda" : "Siswa"}</Judul>
      <KartuDaftar>
        <BarisDaftar akhir={!absenAnda && !bukaSiswa}
          judul={p.siswa.persenHadir == null ? "Kehadiran siswa belum ada" : tidakMasuk.length ? `${tidakMasuk.length} siswa tidak masuk` : "Semua siswa hadir"}
          sub={p.siswa.persenHadir == null ? "Tampil setelah ada absen yang diisi" : `${beranda ? "" : `Kehadiran ${p.siswa.persenHadir}%. `}${tidakMasuk.length ? bukaSiswa ? "Ketuk untuk menutup" : "Ketuk untuk melihat nama" : ""}`}
          onPress={tidakMasuk.length ? () => setBukaSiswa(!bukaSiswa) : undefined}
          kanan={tidakMasuk.length ? <Ionicons name={bukaSiswa ? "chevron-up" : "chevron-down"} size={20} color={W.redup} /> : undefined} />
        {bukaSiswa && <View style={s.siswa}>{p.perKelas.filter(k => k.tidakHadir.length).map(k => <View key={k.id} style={{ gap: 2 }}>
          <T tebal ukuran={14}>Kelas {k.nama}</T>
          {k.tidakHadir.map((x, i) => <T key={i} ukuran={14} redup>{x.nama}: {ringkasStatus(x.status)}</T>)}
        </View>)}</View>}
        {absenAnda && <KehadiranAnda />}
      </KartuDaftar>
    </View>}
  </Layar>;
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
      {jamKe.map(jam => <View key={jam} style={[s.jam, jam === jamKini && { backgroundColor: W.emas }]}>
        <T berat={700} ukuran={13} style={{ color: jam === jamKini ? "#3D2600" : W.redup }}>{jam}</T>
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

function Rincian({ j, hariIni, bisaIsi, onTutup, onCatatan }: { j: JadwalPapan; hariIni: boolean; bisaIsi: boolean; onTutup: () => void; onCatatan: () => void }) {
  const r = j.pertemuan?.rekap;
  const tidakHadir = r ? r.S + r.I + r.A : 0;
  const penjelasan = j.pertemuan && r
    ? `${r.H} siswa hadir${tidakHadir ? `, ${tidakHadir} tidak hadir` : ""}. ${j.pertemuan.pengganti ? `Diisi pengganti, ${j.pertemuan.namaGuru.split(",")[0]}. ` : ""}${j.pertemuan.diperiksa ? "Catatannya sudah diperiksa." : "Catatannya belum diperiksa."}`
    : j.statusGuru && j.statusGuru !== "HADIR" ? `Guru ${LABEL_STATUS_GURU[j.statusGuru].toLowerCase()} ${hariIni ? "hari ini" : "hari itu"}${j.keteranganGuru ? `: ${j.keteranganGuru}` : ""}.`
    : j.keadaan === "NANTI" ? "Belum waktunya."
    : j.statusGuru === "HADIR" ? "Gurunya hadir, tetapi absen siswa belum dikirim." : hariIni ? "Gurunya belum absen." : "Gurunya tidak absen.";
  return <Kartu style={{ borderWidth: 2, borderColor: W.teks, gap: 6 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><Judul kecil>{j.kelas.nama}, {singkatMapel(namaMapel(j))}</Judul></View>
      <Ket jenis={SEL[j.keadaan].ket} teks={SEL[j.keadaan].label} />
      <Pressable accessibilityRole="button" accessibilityLabel="Tutup rincian" hitSlop={8} onPress={onTutup} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="close" size={22} color={W.redup} />
      </Pressable>
    </View>
    <T ukuran={15}>{j.guru.nama.split(",")[0]}{namaMapel(j) === j.mapel.nama ? "" : ` (${singkatMapel(j.mapel.nama)})`}, jam {teksJam(j.jamMulai, j.jamSelesai)} ({j.waktu.replace(/:/g, ".")})</T>
    <T redup>{penjelasan}</T>
    <View style={{ height: 2 }} />
    {j.pertemuan ? <Tombol jenis="garis" judul="Baca catatannya" onPress={onCatatan} />
      : bisaIsi && j.keadaan !== "NANTI" ? <Tombol judul="Isi sebagai pengganti" onPress={() => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id } })} /> : null}
  </Kartu>;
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
  const [judul, sub, ket] = absen ? [`Kehadiran Anda: ${LABEL_STATUS_GURU[absen.status].toLowerCase()}, ${jamTitik(jamDiZona(zona, absen.waktuMasuk))}`, absen.jarakMeter != null ? `${absen.jarakMeter} meter dari titik absen` : absen.keterangan ?? "", <Ket key="k" jenis="ok" teks="Tercatat" />] as const
    : antre ? ["Kehadiran Anda", antre.galat ? "Absen ditolak, ketuk untuk memperbaiki" : "Dikirim otomatis saat ada internet", <Ket key="k" jenis={antre.galat ? "merah" : "emas"} teks={antre.galat ? "Perbaiki" : "Di HP"} />] as const
    : bukti === hariIni ? ["Kehadiran Anda", "Absen pagi terkirim", <Ket key="k" jenis="ok" teks="Terkirim" />] as const
    : libur ? ["Hari ini libur", "Ketuk untuk absen jika Anda datang", <Ket key="k" jenis="abu" teks="Tidak wajib" />] as const
    : ["Anda belum absen pagi", "Ketuk untuk absen", <Ket key="k" jenis="emas" teks="Belum" />] as const;
  return <BarisDaftar akhir judul={judul} sub={sub} kanan={ket} onPress={() => router.push("/absen")} />;
}

const s = StyleSheet.create({
  hero: { marginHorizontal: -16, marginTop: -16, padding: 16, gap: 12, backgroundColor: W.putih, borderBottomWidth: 1, borderColor: W.garis },
  tanggal: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  akun: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  papan: { marginHorizontal: -6, paddingHorizontal: 10, paddingVertical: 12, gap: 10 },
  baris: { flexDirection: "row", alignItems: "center", gap: 3, marginBottom: 3 },
  kelas: { width: 42 },
  jam: { flex: 1, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  garisGanda: { height: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#8FA89D", marginBottom: 5 },
  sel: { minWidth: 0, height: 46, borderRadius: 8, borderWidth: 2.5, alignItems: "center", justifyContent: "center" },
  legenda: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6, paddingHorizontal: 4 },
  siswa: { gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
});
