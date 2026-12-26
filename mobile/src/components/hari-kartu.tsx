/** Beranda guru sebagai satu garis: dari tiba di madrasah sampai pelajaran terakhir. Tampilan coba, dinyalakan di Akun. */
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Fragment, useState, type PropsWithChildren, type ReactNode } from "react";
import { PixelRatio, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ItemAntrean } from "@/lib/antrean";
import { bagianLewat, gambarPekan, lamaMengajar, letakDatang, rentang, susunHari, tanpaGuruSaatKosong, tinggiKartu, type BarisHari } from "@/lib/garis-hari";
import { istirahatPelajaran, istirahatSekarang, type Istirahat } from "@/lib/istirahat";
import { inisialNama, tanpaGelar } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { aturTampilanKartu } from "@/lib/tampilan";
import { hitungHadir, LABEL_STATUS_GURU, type JadwalUmum, type Rekap, type ResponsHariIni, type StatusGuru, type StatusSiswa } from "@/lib/tipe";
import { keadaanPelajaran, keadaanPengganti, type KeadaanPelajaran } from "@/lib/tugas";
import { formatTanggal, jamBuka, jamTitik } from "@/lib/waktu";
import { bukaPelajaran, mapelDiajar, useBeranda, type PelajaranSaya } from "./beranda-guru";
import { Daftar, JudulBagian, LayarBuku, Lembar, Lis, Opsi, Ruang } from "./buku";
import { BarGelap, CelahIstirahat, Kartu, RekapKartu, RUPA, TautanKartu, teksTidakMasuk, TombolKartu, type RupaKartu } from "./kartu";
import { StatusSinkron } from "./status-sinkron";
import { Pesan, T, Tombol, W } from "./ui";
import { getar } from "./v2";

type HariPekan = NonNullable<ResponsHariIni["sepekan"]>[number];

/** Satu pelajaran yang diajar guru ini hari ini, miliknya sendiri maupun yang ia gantikan. */
type IsiKartu = {
  id: string; waktu: string; jam: number; kelas: string; mapel: string; siswa?: number; keadaan: KeadaanPelajaran;
  rekap?: Rekap; materi?: string; diperiksa?: boolean; diisiOleh?: string; menggantikan?: string; antre?: ItemAntrean; buka: () => void;
};

const tanpaTahun = (tanggal: string) => formatTanggal(tanggal).replace(/ \d{4}$/, "");
const jumlahJam = (j: { jamMulai: number; jamSelesai: number }) => j.jamSelesai - j.jamMulai + 1;
const rekapAntre = (x: ItemAntrean) => hitungHadir((x.body.absensi as { status: StatusSiswa }[]).map((a) => a.status));

function dariJadwal(j: PelajaranSaya, kini: string, libur: boolean): IsiKartu {
  const { antre, pertemuan: p } = j;
  return {
    id: j.id, waktu: j.waktu, jam: jumlahJam(j), kelas: j.kelas.nama, mapel: mapelDiajar(j), siswa: j.siswa.length, keadaan: keadaanPelajaran(j, kini, libur), antre, buka: () => bukaPelajaran(j),
    ...(antre ? { rekap: rekapAntre(antre), materi: String(antre.body.materi ?? "") }
      : p && { rekap: hitungHadir(Object.values(p.absensi).map((a) => a.status)), materi: p.materi, diperiksa: p.diperiksa, diisiOleh: p.pengganti ? tanpaGelar(p.namaGuru) : undefined }),
  };
}

/** Kelas guru lain yang hari ini diajar guru ini: yang masih di HP, lalu yang sudah tercatat di server. */
function yangDigantikan(antrean: ItemAntrean[], lain: JadwalUmum[], hari: string, nama: string): IsiKartu[] {
  const diHp = antrean.flatMap((x): IsiKartu[] => {
    const j = x.jadwal;
    if (x.path !== "/api/pertemuan" || x.body.tanggal !== hari || !j || j.milikSaya) return [];
    return [{
      id: j.id, waktu: j.waktu, jam: jumlahJam(j), kelas: j.kelas.nama, mapel: j.pengganti?.pilihan.find((m) => m.id === x.body.mapelId)?.nama ?? j.mapel.nama, keadaan: "isi",
      rekap: rekapAntre(x), materi: String(x.body.materi ?? ""), menggantikan: tanpaGelar(j.guru.nama), antre: x,
      buka: () => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id, antreanId: x.id } }),
    }];
  });
  return [...diHp, ...lain.flatMap((j): IsiKartu[] => j.pertemuan?.pengganti && j.pertemuan.namaGuru === nama && !diHp.some((k) => k.id === j.id) ? [{
    id: j.id, waktu: j.waktu, jam: jumlahJam(j), kelas: j.kelas.nama, mapel: (j.pertemuan.mapel ?? j.mapel).nama, keadaan: "isi",
    rekap: j.pertemuan.rekap, diperiksa: j.pertemuan.diperiksa, menggantikan: tanpaGelar(j.guru.nama),
    buka: () => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: j.id } }),
  }] : [])];
}

export function HariKartu() {
  const { pengguna, profil } = useSaya();
  const { data, memuat, offline, galat, antrean, hari, kini, segar, libur, jadwal, istirahat, pagi, pengganti, segarkan, absen, status, datang, keAbsen, jamDatang } = useBeranda();
  const [dipilih, setDipilih] = useState<string | null>(null);
  const sepekan = data?.sepekan ?? [];
  const tanggal = sepekan.find((h) => h.tanggal === dipilih)?.tanggal ?? hari;
  const hariIni = tanggal === hari;
  // Data tersimpan dari hari sebelumnya tetap berisi jadwal sepekan, jadi garis hari ini masih bisa dilihat
  const hanyaLihat = !hariIni || !segar ? sepekan.find((h) => h.tanggal === tanggal) : undefined;
  const berikutnya = sepekan.find((h) => h.tanggal > hari && !h.libur && h.jadwal.length);

  const guruLain = pengganti.data?.jadwal ?? [];
  const milik = jadwal.map((j) => dariJadwal(j, kini, !!libur));
  const digantikan = segar ? yangDigantikan(antrean, guruLain, hari, pengguna.nama) : [];
  const kartu = [...milik, ...digantikan];
  const tawaran = datang === "hadir" && !libur ? tanpaGuruSaatKosong(guruLain.filter((j) => !digantikan.some((k) => k.id === j.id)), kartu, kini) : [];
  const jumlahKosong = guruLain.filter((j) => keadaanPengganti(j, kini) === "kini").length;
  const terisi = milik.filter((k) => k.keadaan === "isi" && !k.antre?.galat).length;
  const tertinggal = antrean.filter((x) => x.body.tanggal !== hari);
  const adaLainnya = !libur || pengguna.kelasWali.length > 0 || pengguna.peran !== "GURU";

  const sub = (() => {
    if (!data) return memuat ? "Memuat jadwal" : "Jadwal belum ada di HP ini";
    if (hanyaLihat) return hanyaLihat.libur ?? (hanyaLihat.jadwal.length ? `${hanyaLihat.jadwal.length} kelas` : "Tidak ada jadwal mengajar");
    if (!segar) return "Jadwal hari ini belum ada di HP";
    const tambahan = digantikan.length ? `, ditambah ${digantikan.length} menggantikan` : "";
    if (libur) return `${libur}${tambahan}`;
    if (!milik.length) return digantikan.length ? `Menggantikan ${digantikan.length} kelas` : "Tidak ada jadwal mengajar";
    if (terisi) return `${terisi < milik.length ? `${terisi} dari ${milik.length} kelas` : terisi === 1 ? "Kelas hari ini" : `Semua ${terisi} kelas`} sudah diisi${tambahan}`;
    return `${milik.length} kelas, ${milik.reduce((n, k) => n + k.jam, 0)} jam mengajar${tambahan}`;
  })();

  return <LayarBuku segarkan={segarkan} memuat={memuat} kepala={<KepalaHari judul={tanpaTahun(tanggal)} sub={sub} nama={pengguna.nama} />}>
    <BarGelap />
    {sepekan.length > 0 && <Pekan sepekan={sepekan} istirahat={istirahat} hari={hari} dipilih={tanggal} onPilih={(t) => { getar(); setDipilih(t === hari ? null : t); }} />}
    {!hariIni && <View style={s.sisi}><TautanKartu judul="Kembali ke hari ini" onPress={() => setDipilih(null)} /></View>}
    {galat && <Ruang style={s.ruang}><Pesan jenis="galat" teks={galat} /></Ruang>}
    {!data && <Ruang style={s.ruang}>
      {!memuat && offline && <Pesan jenis="antre" teks="Belum ada jadwal tersimpan di HP ini. Sambungkan internet dulu." />}
      {!memuat && <Tombol jenis="garis" judul="Muat ulang jadwal" onPress={segarkan} />}
    </Ruang>}
    {!data && memuat && <View accessibilityRole="progressbar" accessibilityLabel="Memuat jadwal" style={[s.garisHari, { paddingTop: 74 }]}>
      {[124, 34, 124].map((tinggi, i) => <BarisGaris key={i}>{tinggi > 40 ? <Kartu rupa="nanti" tinggi={tinggi} /> : <View style={{ height: tinggi }} />}</BarisGaris>)}
    </View>}
    {data && !segar && hariIni && <Ruang style={s.ruang}><Pesan jenis="antre" teks="Sambungkan internet sebentar. Absen datang dan absen siswa hari ini baru bisa diisi setelah jadwalnya diperbarui." /></Ruang>}
    {tertinggal.length > 0 && hariIni && <Ruang style={s.ruang}>
      <Kartu rupa="ditolak" onPress={() => router.navigate("/antrean")} label={`${tertinggal.length} isian hari sebelumnya belum terkirim. Ketuk untuk melihat.`}>
        <T berat={700} ukuran={15.5}>{tertinggal.length} isian hari sebelumnya belum terkirim</T>
      </Kartu>
    </Ruang>}

    {hanyaLihat ? <GarisLain h={hanyaLihat} istirahat={istirahat} lewat={!hariIni && tanggal < hari} />
      : data && segar && <>
        {!!libur && <View style={s.libur}><KartuLibur nama={libur} datang={datang} keAbsen={keAbsen} /></View>}
        {(!libur || kartu.length > 0) && <GarisHariIni kartu={kartu} tawaran={tawaran} istirahat={istirahat} kini={kini} berhalangan={datang === "halangan"} mapelSaya={profil?.mapel ?? []} datangDulu={datang === "belum" || datang === "ditolak"}
          jamDatang={datang === "hadir" ? jamDatang ?? (pagi ? "" : null) : null}
          datang={!libur && <AbsenDatang datang={datang} status={status} jam={jamDatang} tersimpan={!!pagi && !pagi.galat} diLuar={absen?.dalamRadius === false} galat={pagi?.galat} keAbsen={keAbsen} />} />}
        {!milik.length && berikutnya && <>
          <JudulBagian>{`Mengajar lagi ${tanpaTahun(berikutnya.tanggal)}`}</JudulBagian>
          <GarisLain h={berikutnya} istirahat={istirahat} />
        </>}
      </>}

    {data && <View style={{ paddingTop: 6 }}>
      {adaLainnya && <JudulBagian>Lainnya</JudulBagian>}
      {adaLainnya && <Daftar>
        {pengguna.kelasWali.length > 0 && <Lis ikon="people" judul={`Kelas binaan ${pengguna.kelasWali.map((k) => k.nama).join(", ")}`} tanda={[{ teks: "Anda wali kelasnya" }]} onPress={() => router.navigate("/kelas")} />}
        {!libur && <Lis ikon="swap-horizontal" judul="Gantikan guru lain" tanda={[jumlahKosong ? { teks: `${jumlahKosong} kelas belum ada gurunya`, nada: "perhatian" } : { teks: "Kelas yang gurunya berhalangan" }]} onPress={() => router.navigate("/pengganti")} />}
        {pengguna.peran !== "GURU" && <>
          <Lis ikon="calendar" judul="Jadwal mengajar sepekan" onPress={() => router.navigate("/jadwal")} />
          <Lis ikon="book" judul="Nilai siswa" onPress={() => router.navigate("/nilai")} />
        </>}
      </Daftar>}
      <View style={s.coba}>
        <T redup ukuran={14.5}>Ini tampilan coba.</T>
        <TautanKartu judul="Kembali ke tampilan biasa" onPress={() => void aturTampilanKartu(false).catch(() => {})} />
      </View>
    </View>}
  </LayarBuku>;
}

function KepalaHari({ judul, sub, nama }: { judul: string; sub: string; nama: string }) {
  const { top } = useSafeAreaInsets();
  return <View style={[s.kepala, { paddingTop: top + 8 }]}>
    <View style={{ flex: 1, minWidth: 0 }}>
      <T accessibilityRole="header" ringkas berat={800} ukuran={21.5} style={{ color: W.utamaTua, letterSpacing: -0.4 }}>{judul}</T>
      <T redup numberOfLines={2} ukuran={14.5}>{sub}</T>
    </View>
    <StatusSinkron warna={W.utamaTua} />
    <Pressable accessibilityRole="button" accessibilityLabel="Akun saya" onPress={() => router.navigate("/akun")} style={({ pressed }) => [s.aku, pressed && { opacity: 0.8 }]}>
      <T berat={800} ukuran={15} style={{ color: W.putih }}>{inisialNama(nama)}</T>
    </Pressable>
  </View>;
}

/** Tiap hari membawa gambar kecil jam mengajarnya; menyentuhnya menampilkan garis hari itu. */
function Pekan({ sepekan, istirahat, hari, dipilih, onPilih }: { sepekan: HariPekan[]; istirahat?: Istirahat[]; hari: string; dipilih: string; onPilih: (t: string) => void }) {
  const gambar = gambarPekan(sepekan, istirahat);
  return <View accessibilityRole="tablist" style={s.pekan}>{sepekan.map((h, i) => {
    const aktif = h.tanggal === dipilih, sekarang = h.tanggal === hari;
    const isi = h.libur ? `libur, ${h.libur}` : h.jadwal.length ? `${h.jadwal.length} kelas` : "tidak mengajar";
    return <Pressable key={h.tanggal} accessibilityRole="tab" accessibilityState={{ selected: aktif }} accessibilityLabel={`${tanpaTahun(h.tanggal)}${sekarang ? ", hari ini" : ""}, ${isi}`}
      onPress={() => onPilih(h.tanggal)} style={({ pressed }) => [s.hari, aktif && { backgroundColor: RUPA.nanti.latar }, pressed && { opacity: 0.7 }]}>
      <T ringkas berat={sekarang ? 700 : 500} ukuran={13} style={{ color: sekarang ? W.utamaTua : W.redup }}>{formatTanggal(h.tanggal).slice(0, 3)}</T>
      <T ringkas berat={800} ukuran={18.5} style={{ color: sekarang ? W.utamaTua : h.libur ? W.redup : W.teks, letterSpacing: -0.3 }}>{Number(h.tanggal.slice(8))}</T>
      {h.libur ? <T ringkas redup ukuran={12} style={{ lineHeight: 14 }}>Libur</T> : <View style={s.batang}>
        {[...gambar[i].dasar.map((b) => ({ ...b, warna: "#CBD5D0" })), ...gambar[i].isi.map((b) => ({ ...b, warna: W.utama }))].map((b, n) =>
          <View key={n} style={{ position: "absolute", top: 0, bottom: 0, left: `${b.kiri}%`, width: `${b.lebar}%`, paddingRight: 1 }}><View style={{ flex: 1, backgroundColor: b.warna }} /></View>)}
      </View>}
    </Pressable>;
  })}</View>;
}

/** Satu baris di garis hari: jamnya di kiri, garis yang menghijau sampai jam sekarang, lalu isinya. */
function BarisGaris({ jam = "", lewat = 0, ujung, children }: PropsWithChildren<{ jam?: string; /** 0 sampai 1 */ lewat?: number; ujung?: boolean }>) {
  return <View style={s.baris}>
    <T ringkas berat={700} ukuran={13.5} style={s.jam}>{jamTitik(jam)}</T>
    <View style={s.lajur}>
      <View style={[s.garis, ujung ? { height: 13 } : { bottom: 0 }]} />
      {lewat > 0 && <View style={[s.garis, { height: ujung ? 13 : `${lewat * 100}%`, backgroundColor: W.utama }]} />}
    </View>
    <View style={s.isi}>{children}</View>
  </View>;
}

const TeksGaris = ({ children }: { children: string }) => <View style={s.teksGaris}><T redup ukuran={14.5}>{children}</T></View>;

/** Istirahat dan jam kosong sama di hari ini maupun hari lain. */
function BarisSela({ b, kini }: { b: BarisHari<unknown, unknown>; kini?: string }) {
  const lewat = kini ? bagianLewat(b, kini) : 0, sekarang = lewat > 0 && lewat < 1;
  if (b.jenis === "istirahat") return <BarisGaris jam={b.mulai} lewat={lewat}><View accessible style={s.istirahat}>
    <T berat={sekarang ? 700 : 400} ukuran={14} style={{ color: sekarang ? W.utamaTua : W.redup }}>{sekarang ? "Sedang istirahat" : "Istirahat"} sampai {jamTitik(b.selesai)}</T>
  </View></BarisGaris>;
  return <BarisGaris jam={b.mulai} lewat={lewat} ujung={b.jenis === "selesai"}><TeksGaris>{b.jenis === "selesai" ? "Selesai mengajar" : "Jam kosong"}</TeksGaris></BarisGaris>;
}

function GarisHariIni({ kartu, tawaran, istirahat, kini, berhalangan, mapelSaya, datang, datangDulu, jamDatang }: {
  kartu: IsiKartu[]; tawaran: JadwalUmum[]; istirahat?: Istirahat[]; kini: string; berhalangan: boolean; mapelSaya: string[];
  datang: ReactNode; /** Absen datang masih harus dikerjakan, jadi selalu paling atas */ datangDulu: boolean; jamDatang: string | null;
}) {
  const baris = susunHari(kartu, istirahat, tawaran);
  const awal = baris[0]?.mulai ?? "";
  const letak = jamDatang && !datangDulu ? letakDatang(baris, jamDatang) : 0;
  const jamBaris = datangDulu ? (awal && kini >= awal ? "" : kini) : jamDatang ?? "";
  const barisDatang = <BarisGaris key="datang" jam={jamBaris} lewat={datangDulu ? (awal && kini >= awal ? 1 : 0) : letak || !awal || !jamBaris ? 1 : bagianLewat({ mulai: jamBaris, selesai: awal }, kini)} ujung={!baris.length}>{datang}</BarisGaris>;
  // Satu tombol hijau penuh di layar: absen datang lebih dulu, baru kelas yang sedang berjalan
  const utama = !datangDulu;
  return <View style={s.garisHari}>
    {letak === 0 && !!datang && barisDatang}
    {baris.map((b, i) => <Fragment key={`${b.jenis}-${b.mulai}-${i}`}>
      {b.jenis === "pelajaran" ? <BarisGaris jam={b.mulai} lewat={bagianLewat(b, kini)}><KartuPelajaran k={b.pelajaran} istirahat={istirahat} kini={kini} berhalangan={berhalangan} utama={utama} /></BarisGaris>
        : b.jenis === "tanpa-guru" ? <BarisGaris jam={b.mulai} lewat={bagianLewat(b, kini)}><KelasTanpaGuru kelas={b.kelas} jadwal={kartu} kini={kini} mapelSaya={mapelSaya} /></BarisGaris>
          : <BarisSela b={b} kini={kini} />}
      {letak === i + 1 && !!datang && barisDatang}
    </Fragment>)}
  </View>;
}

/** Hari lain dalam sepekan: hanya untuk dilihat, tanpa keadaan isian. */
function GarisLain({ h, istirahat, lewat }: { h: HariPekan; istirahat?: Istirahat[]; lewat?: boolean }) {
  const baris = h.libur ? [] : susunHari(h.jadwal, istirahat);
  return <View style={s.garisHari}>
    {!baris.length && <View style={s.sisi}><Kartu rupa="polos" tinggi={62}>
      <T berat={800} ukuran={17.5}>{h.libur ?? "Tidak ada jadwal mengajar"}</T>
      {!!h.libur && <T redup ukuran={15}>Tidak ada pelajaran.</T>}
    </Kartu></View>}
    {baris.map((b, i) => {
      if (b.jenis !== "pelajaran") return <BarisSela key={i} b={b} />;
      const { kelas, mapel, waktu } = b.pelajaran, jeda = istirahatPelajaran(waktu, istirahat);
      return <BarisGaris key={i} jam={b.mulai}>
        <Kartu rupa="nanti" tinggi={tinggiKartu(lamaMengajar(waktu, istirahat), true)} label={[kelas, mapel, `pukul ${jamTitik(b.mulai)} sampai ${jamTitik(b.selesai)}`].join(", ")}>
          <T berat={800} ukuran={18} style={{ color: RUPA.nanti.teks }}>{kelas}</T>
          <T redup ukuran={14.5}>{mapel}</T>
          <T redup ukuran={14} style={s.bawah}>{[`Sampai ${jamTitik(b.selesai)}`, ...jeda.map((r) => `istirahat ${jamTitik(r.mulai)} sampai ${jamTitik(r.selesai)}`)].join(", ")}</T>
        </Kartu>
      </BarisGaris>;
    })}
    {lewat && !!baris.length && <View style={s.sisi}><TautanKartu judul="Lihat isiannya di Riwayat" onPress={() => router.navigate("/buku")} /></View>}
  </View>;
}

function KartuPelajaran({ k, istirahat, kini, berhalangan, utama }: { k: IsiKartu; istirahat?: Istirahat[]; kini: string; berhalangan: boolean; utama: boolean }) {
  const { mulai, selesai } = rentang(k);
  const ditolak = k.antre?.galat, isi = k.keadaan === "isi", bisaDiisi = k.keadaan === "kini" || k.keadaan === "lewat";
  const berlangsung = !!mulai && mulai <= kini && kini < selesai;
  const rupa: RupaKartu = ditolak ? "ditolak" : isi ? "isi" : berhalangan ? "nanti" : k.keadaan === "libur" ? "polos" : k.keadaan as RupaKartu;
  const { teks, redup } = RUPA[rupa];
  const tinggi = tinggiKartu(lamaMengajar(k.waktu, istirahat), isi);
  const jam = `${k.jam} jam`;

  if (isi && !ditolak && k.rekap) {
    const ket = k.diperiksa ? "Sudah diperiksa" : k.antre ? "Tersimpan di HP" : k.diisiOleh ? `Digantikan ${k.diisiOleh}` : "Ubah";
    return <Kartu rupa="isi" berlangsung={berlangsung} diperiksa={k.diperiksa} tinggi={tinggi} onPress={k.buka}
      label={[k.kelas, k.menggantikan && `menggantikan ${k.menggantikan}`, k.mapel, k.materi, `${k.rekap.H} hadir`, teksTidakMasuk(k.rekap), ket === "Ubah" ? "Ketuk untuk mengubah" : ket].filter(Boolean).join(", ")}>
      <T berat={800} ukuran={18} style={{ color: teks }}>{k.kelas}{!!k.menggantikan && <T berat={600} ukuran={14.5} style={{ color: redup }}>{`  menggantikan ${k.menggantikan}`}</T>}</T>
      <T numberOfLines={2} ukuran={14.5} style={{ color: redup }}>{[k.mapel, k.materi].filter(Boolean).join(", ")}</T>
      <View style={[s.bawah, s.barisBawah]}>
        <RekapKartu r={k.rekap} />
        <View style={s.ket}>
          {k.antre && <Ionicons name="phone-portrait-outline" size={15} color={redup} />}
          <T berat={ket === "Ubah" ? 700 : 500} ukuran={14} style={{ color: redup }}>{ket}</T>
        </View>
      </View>
    </Kartu>;
  }

  const jeda = kini < selesai && !ditolak ? istirahatPelajaran(k.waktu, istirahat) : [], jedaKini = istirahatSekarang(jeda, kini);
  const tanda = ditolak ? "Belum masuk" : k.keadaan === "lewat" && !berhalangan ? "Belum diisi" : "";
  const keterangan = ditolak ? ditolak
    : berhalangan ? "Perlu guru pengganti"
      : k.keadaan === "lewat" ? "Bisa diisi sampai malam ini"
        : k.keadaan === "nanti" ? `${jam}, bisa diisi mulai ${jamTitik(jamBuka(k.waktu))}`
          : kini < mulai ? `${jam}, mulai ${jamTitik(mulai)}` : `${jam}, sampai ${jamTitik(selesai)}`;
  return <Kartu rupa={rupa} tinggi={tinggi} onPress={bisaDiisi || ditolak ? k.buka : undefined}
    label={bisaDiisi || ditolak ? undefined : [k.kelas, k.mapel, `pukul ${jamTitik(mulai)}`, keterangan, ...jeda.map((r) => `istirahat ${jamTitik(r.mulai)} sampai ${jamTitik(r.selesai)}`)].join(", ")}>
    <View style={s.barisJudul}>
      <T berat={800} ukuran={18} style={{ color: teks }}>{k.kelas}</T>
      {!!tanda && <T berat={700} ukuran={14.5} style={{ color: ditolak ? W.merah : teks }}>{tanda}</T>}
    </View>
    <T ukuran={14.5} style={{ color: redup }}>{[k.mapel, k.menggantikan ? `menggantikan ${k.menggantikan}` : k.siswa && `${k.siswa} siswa`].filter(Boolean).join(", ")}</T>
    <T berat={ditolak ? 600 : 400} ukuran={14.5} style={[!jeda.length && s.bawah, { color: ditolak ? W.merah : redup }]}>{keterangan}</T>
    {jeda.map((r, i) => <Fragment key={r.mulai}>
      <CelahIstirahat sekarang={r === jedaKini} teks={r === jedaKini ? `Sedang istirahat sampai ${jamTitik(r.selesai)}` : `Istirahat ${jamTitik(r.mulai)} sampai ${jamTitik(r.selesai)}`} />
      <T ukuran={14.5} style={{ color: redup }}>Lanjut {jamTitik(r.selesai)} sampai {jamTitik(jeda[i + 1]?.mulai ?? selesai)}</T>
    </Fragment>)}
    {ditolak ? <View style={s.tombol}><TombolKartu judul="Perbaiki isian" label={`Perbaiki isian ${k.kelas}`} onPress={k.buka} /></View>
      : berhalangan ? bisaDiisi && <TautanKartu judul="Saya yang mengajar" onPress={k.buka} />
        : k.keadaan === "kini" ? <View style={s.tombol}><TombolKartu jenis={utama ? "utama" : "garis"} judul="Isi absen dan materi" label={`Isi absen dan materi ${k.kelas}`} onPress={k.buka} /></View>
          : k.keadaan === "lewat" && <View style={s.tombol}><TombolKartu jenis="putih" judul="Isi sekarang" label={`Isi absen ${k.kelas} sekarang`} onPress={k.buka} /></View>}
  </Kartu>;
}

const PALING_BANYAK = 2;

/** Hanya tampil untuk guru yang kosong di jam itu. Yang belum mulai cukup kabar pendek, karena belum bisa diisi. */
function KelasTanpaGuru({ kelas, jadwal, kini, mapelSaya }: { kelas: JadwalUmum[]; jadwal: IsiKartu[]; kini: string; mapelSaya: string[] }) {
  const awal = rentang(kelas[0]).mulai;
  return <View style={{ gap: 4 }}>{kelas.slice(0, PALING_BANYAK).map((k, i) => {
    const { mulai, selesai } = rentang(k), buka = jamBuka(k.waktu) ?? "", bisa = kini >= buka;
    const berikut = jadwal.map((j) => rentang(j).mulai).filter((m) => m >= selesai).sort()[0];
    const sebab = `${tanpaGelar(k.guru.nama)} ${k.statusGuru ? LABEL_STATUS_GURU[k.statusGuru].toLowerCase() : "belum absen datang"}`;
    return <Kartu key={k.id} rupa="tanpa-guru">
      <T berat={800} ukuran={18} style={s.putih}>{k.kelas.nama} belum ada gurunya</T>
      <T ukuran={14.5} style={s.putih}>{k.mapel.nama}, {sebab}.{bisa && mulai !== awal ? ` Pukul ${jamTitik(mulai)} sampai ${jamTitik(selesai)}.` : ""}</T>
      {bisa ? <>
        {i === 0 && <T ukuran={14.5} style={s.putih}>
          {berikut ? `Anda kosong sampai ${jamTitik(berikut)}.` : jadwal.length ? "Jam mengajar Anda sudah selesai." : "Anda kosong hari ini."} Di sana Anda tetap mengajar {mapelSaya.length === 1 ? mapelSaya[0] : "mapel Anda sendiri"}.
        </T>}
        <View style={s.tombol}><TombolKartu jenis="putih" judul="Saya gantikan" label={`Saya gantikan di ${k.kelas.nama}`} onPress={() => router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: k.id } })} /></View>
      </> : <T berat={600} ukuran={14.5} style={s.putih}>{mulai !== awal ? `Pukul ${jamTitik(mulai)}, bisa` : "Bisa"} Anda gantikan mulai {jamTitik(buka)}.</T>}
    </Kartu>;
  })}
  {kelas.length > PALING_BANYAK && <TautanKartu warna={W.merah} judul={`${kelas.length - PALING_BANYAK} kelas lain juga belum ada gurunya`} onPress={() => router.navigate("/pengganti")} />}
  </View>;
}

const HALANGAN = ["SAKIT", "IZIN", "DINAS", "CUTI"] as const satisfies readonly StatusGuru[];

function AbsenDatang({ datang, status, jam, tersimpan, diLuar, galat, keAbsen }: {
  datang: "belum" | "hadir" | "halangan" | "ditolak"; status: StatusGuru | null; jam: string | null; tersimpan: boolean; diLuar: boolean; galat?: string; keAbsen: () => void;
}) {
  const [memilih, setMemilih] = useState(false);
  if (datang === "hadir") {
    const ket = [diLuar && "di luar madrasah", tersimpan && "tersimpan di HP"].filter(Boolean).join(", ");
    return <Pressable accessibilityRole="button" accessibilityLabel={`Absen datang sudah tercatat${jam ? ` pukul ${jamTitik(jam)}` : ""}${ket ? `, ${ket}` : ""}. Ketuk untuk melihat.`} onPress={keAbsen} style={({ pressed }) => [s.datang, pressed && { opacity: 0.6 }]}>
      <Ionicons name="checkmark" size={19} color={W.utama} />
      <T berat={600} ukuran={14.5} style={{ color: W.utamaTua }}>Absen datang{!!ket && <T berat={600} ukuran={14.5} style={{ color: W.kuning }}>, {ket}</T>}</T>
    </Pressable>;
  }
  if (datang === "halangan" && status) return <Kartu rupa="polos" onPress={keAbsen} label={`Hari ini Anda ${LABEL_STATUS_GURU[status].toLowerCase()}. Sudah dilaporkan. Ketuk untuk melihat.`}>
    <T berat={800} ukuran={18}>{LABEL_STATUS_GURU[status]}</T>
    <T redup ukuran={14.5}>Sudah dilaporkan{tersimpan ? ", masih tersimpan di HP" : ""}. Kelas Anda hari ini masuk daftar yang perlu digantikan.</T>
  </Kartu>;
  if (datang === "ditolak") return <Kartu rupa="ditolak" onPress={keAbsen}>
    <T berat={800} ukuran={18}>Absen datang belum masuk</T>
    <T berat={600} ukuran={14.5} style={{ color: W.merah }}>{galat}</T>
    <View style={s.tombol}><TombolKartu judul="Perbaiki absen" ikon="camera" onPress={keAbsen} /></View>
  </Kartu>;
  return <Kartu rupa="kini">
    <T berat={800} ukuran={18}>Absen datang</T>
    <T redup ukuran={14.5}>Ambil foto di madrasah. Lokasinya ikut dicatat.</T>
    <View style={s.tombol}><TombolKartu judul="Ambil foto" ikon="camera" onPress={keAbsen} /></View>
    <TautanKartu tengah judul="Saya tidak bisa masuk hari ini" onPress={() => setMemilih(true)} />
    <Lembar buka={memilih} judul="Tidak masuk karena apa?" onTutup={() => setMemilih(false)}>
      {HALANGAN.map((x) => <Opsi key={x} teks={LABEL_STATUS_GURU[x]} dipilih={false} onPress={() => { setMemilih(false); router.push({ pathname: "/absen", params: { status: x } }); }} />)}
    </Lembar>
  </Kartu>;
}

function KartuLibur({ nama, datang, keAbsen }: { nama: string; datang: "belum" | "hadir" | "halangan" | "ditolak"; keAbsen: () => void }) {
  return <Kartu rupa="polos" tinggi={78}>
    <T berat={800} ukuran={18}>{nama}</T>
    <T redup ukuran={14.5}>{datang === "belum" ? "Tidak ada pelajaran. Tidak perlu absen, kecuali Anda datang." : datang === "ditolak" ? "Absen datang Anda belum masuk." : "Tidak ada pelajaran. Absen datang Anda sudah tercatat."}</T>
    <TautanKartu judul={datang === "belum" ? "Absen datang" : datang === "ditolak" ? "Perbaiki absen" : "Lihat absen datang"} onPress={keAbsen} />
  </Kartu>;
}

// Ikut ukuran huruf HP, supaya jam seperti 09.30 tidak terpotong.
const LEBAR_JAM = Math.ceil(55 * Math.min(PixelRatio.getFontScale(), 1.6));
const s = StyleSheet.create({
  kepala: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 18, paddingRight: 14, paddingBottom: 9, backgroundColor: W.putih },
  aku: { width: 44, height: 44, borderRadius: 7, backgroundColor: W.utamaTua, alignItems: "center", justifyContent: "center" },
  pekan: { flexDirection: "row", gap: 4, paddingHorizontal: 12, paddingBottom: 12 },
  hari: { flex: 1, minHeight: 62, alignItems: "center", justifyContent: "center", paddingTop: 5, paddingBottom: 7, paddingHorizontal: 3, borderRadius: 5 },
  batang: { alignSelf: "stretch", height: 8, marginTop: 4, marginBottom: 2 },
  ruang: { paddingTop: 0, paddingBottom: 12, paddingHorizontal: 14 },
  garisHari: { paddingBottom: 4 },
  baris: { flexDirection: "row", paddingRight: 14 },
  jam: { width: LEBAR_JAM, textAlign: "right", paddingRight: 8 },
  lajur: { width: 3 },
  garis: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "#C6D1CB" },
  isi: { flex: 1, minWidth: 0, paddingLeft: 9, paddingBottom: 4 },
  teksGaris: { minHeight: 34, justifyContent: "flex-start" },
  istirahat: { minHeight: 30, justifyContent: "center", borderTopWidth: 1, borderBottomWidth: 1, borderColor: W.garis },
  sisi: { paddingLeft: LEBAR_JAM + 12, paddingRight: 14 },
  libur: { paddingHorizontal: 14, paddingBottom: 6 },
  bawah: { marginTop: "auto", paddingTop: 5 },
  barisJudul: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 },
  barisBawah: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: 10 },
  ket: { flexDirection: "row", alignItems: "center", gap: 4 },
  tombol: { paddingTop: 10, paddingBottom: 2 },
  datang: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44, marginTop: -11 },
  putih: { color: W.putih },
  coba: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, paddingHorizontal: 18, paddingTop: 10 },
});
