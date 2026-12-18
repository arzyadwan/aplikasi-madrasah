import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ket, PitaJam, type JenisKet, type KeadaanBlok } from "@/components/jam";
import { LayarPapan } from "@/components/layar-papan";
import { Judul, Kartu, Layar, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, Hero, KartuDaftar, Kerangka } from "@/components/v2";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { inisialNama, singkatMapel } from "@/lib/nama";
import { useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type ItemJadwal, type KeadaanJadwal } from "@/lib/tipe";
import { formatTanggal, jamBuka, jamDiZona, jamTitik, keadaanJadwal, rentangWaktu, tanggalDiZona, teksJam } from "@/lib/waktu";

// Layar absen pagi dibuka otomatis paling banyak sekali selama aplikasi hidup
let sudahBukaAbsen = false;

export default function Beranda() {
  const { pengguna } = useSaya();
  return pengguna.peran === "GURU" || pengguna.mengajar ? <BerandaGuru /> : <LayarPapan />;
}

const menit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3));

function ketWaktu(j: ItemJadwal, keadaan: KeadaanJadwal, kini: string): { jenis: JenisKet; teks: string } {
  const [mulai, selesai] = rentangWaktu(j.waktu);
  if (keadaan === "TERISI") return { jenis: "ok", teks: "Terisi" };
  if (keadaan === "BERJALAN") return { jenis: "emas", teks: `Sedang berjalan, selesai ${jamTitik(selesai)}` };
  if (keadaan === "LEWAT") return { jenis: "merah", teks: "Sudah lewat, belum diisi" };
  const selisih = mulai ? menit(mulai) - menit(kini) : 0;
  return { jenis: "abu", teks: selisih > 0 && selisih < 60 ? `${selisih} menit lagi` : `Mulai ${jamTitik(mulai)}` };
}

function KartuUtama({ ket, judul, sub, tombol }: { ket: { jenis: JenisKet; teks: string }; judul: string; sub: string; tombol?: ReactNode }) {
  return <Kartu style={s.utama}>
    <View style={{ alignSelf: "flex-start" }}><Ket {...ket} /></View>
    <View><T accessibilityRole="header" berat={800} ukuran={22} style={{ lineHeight: 28, letterSpacing: -0.3 }}>{judul}</T><T redup ukuran={15}>{sub}</T></View>
    {tombol}
  </Kartu>;
}

function BerandaGuru() {
  const { zona, pengguna } = useSaya();
  const { data, memuat, offline, galat, muat } = useHariIni();
  const antrean = useAntrean();
  const bukti = useBuktiAbsen();
  const [waktuKini, setWaktuKini] = useState(() => new Date());
  useSegarkan(muat);
  useFocusEffect(useCallback(() => {
    setWaktuKini(new Date());
    const timer = setInterval(() => setWaktuKini(new Date()), 30000);
    return () => clearInterval(timer);
  }, []));

  const hari = tanggalDiZona(zona, waktuKini);
  const kini = jamDiZona(zona, waktuKini);
  const tanggal = data?.data.tanggal;
  const segar = tanggal === hari;
  const lokal = antrean.filter(x => x.body.tanggal === tanggal);
  const pagi = lokal.find(x => x.path === "/api/absen-guru");
  const isian = new Map(lokal.filter(x => x.path === "/api/pertemuan").map(x => [String(x.body.jadwalId), x]));
  const absen = segar ? data?.absenSaya : null;
  const pagiTerkirim = !!absen || (!!tanggal && bukti === tanggal);
  const pagiSelesai = pagiTerkirim || (!!pagi && !pagi.galat);
  const jadwal = (data?.data.jadwal ?? []).filter(j => j.milikSaya).sort((a, b) => a.jamMulai - b.jamMulai).map(j => {
    const antre = isian.get(j.id);
    const keadaan = keadaanJadwal(!!j.pertemuan, j.waktu, segar ? kini : "00:00");
    const keadaanBlok: KeadaanBlok = antre ? (antre.galat ? "DITOLAK" : "MENUNGGU") : keadaan;
    return { ...j, antre, keadaan, keadaanBlok };
  });
  // Isian yang ditolak server tampil sebagai "Perbaiki" di daftar, bukan sebagai tugas berikutnya
  const belum = jadwal.filter(j => j.keadaan !== "TERISI" && !j.antre);
  const utama = segar && pagiSelesai ? belum.find(j => j.keadaan !== "LEWAT") ?? belum[0] : undefined;
  const bukaUtama = utama && jamBuka(utama.waktu);
  const belumBuka = !!bukaUtama && kini < bukaUtama;
  const daftar = jadwal.filter(j => j.id !== utama?.id);
  const semuaTerisi = jadwal.length > 0 && jadwal.every(j => j.keadaanBlok === "TERISI");
  const menunggu = jadwal.filter(j => j.keadaanBlok === "MENUNGGU").length + (pagi && !pagi.galat ? 1 : 0);

  const perluAbsen = segar && !offline && !galat && !memuat && jadwal.length > 0 && !pagiSelesai && !pagi;
  useEffect(() => {
    if (!perluAbsen || sudahBukaAbsen) return;
    sudahBukaAbsen = true;
    router.push("/absen");
  }, [perluAbsen]);

  const buka = (j: (typeof jadwal)[number]) => router.push({ pathname: "/isi/[jadwalId]", params: j.antre?.galat ? { jadwalId: j.id, antreanId: j.antre.id } : { jadwalId: j.id } });
  const keAbsen = () => router.push("/absen");
  const judul = !data ? "Jadwal hari ini" : !segar ? "Jadwal tersimpan" : !jadwal.length ? "Tidak ada kelas hari ini"
    : semuaTerisi ? "Semua absen kelas terkirim" : `${jadwal.length} kelas hari ini`;

  return <Layar segarkan={muat} memuat={memuat}>
    <Hero style={[s.hero, segar && { paddingBottom: 76 }]}>
      <View style={s.atas}>
        <View style={{ flex: 1 }}>
          <T ukuran={14} style={{ color: "#D3EBE0" }}>{(data?.data.tanggalTeks ?? formatTanggal(hari)).replace(/ \d{4}$/, "")}</T>
          <T accessibilityRole="header" berat={800} ukuran={24} style={{ color: W.putih, lineHeight: 30, letterSpacing: -0.3 }}>{judul}</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Buka akun" hitSlop={4} onPress={() => router.navigate("/akun")} style={s.akun}>
          <T berat={700} ukuran={15} style={{ color: "#3D2600" }}>{inisialNama(pengguna.nama)}</T>
        </Pressable>
      </View>
      {jadwal.length > 0 && <PitaJam jumlah={Math.max(9, ...jadwal.map(j => j.jamSelesai))}
        blok={jadwal.map(j => ({ id: j.id, mulai: j.jamMulai, selesai: j.jamSelesai, teks: j.kelas.nama, keadaan: j.keadaanBlok }))} />}
    </Hero>

    {segar && <View style={{ marginTop: -68 }}>{
      !pagiSelesai ? <KartuUtama ket={pagi?.galat ? { jenis: "merah", teks: "Perlu diperbaiki" } : { jenis: "emas", teks: "Belum absen" }}
          judul={jadwal.length ? "Absen pagi dulu" : "Absen pagi"} sub={pagi?.galat ? "Absen tadi ditolak. Buka untuk memperbaiki." : "Catat kehadiran Anda hari ini."}
          tombol={<Tombol judul={pagi?.galat ? "Perbaiki absen" : "Absen sekarang"} onPress={keAbsen} />} />
      : utama ? <KartuUtama ket={ketWaktu(utama, utama.keadaan, kini)} judul={`${singkatMapel(utama.mapel.nama)} di kelas ${utama.kelas.nama}`}
          sub={`Jam ${teksJam(utama.jamMulai, utama.jamSelesai)}, ${utama.siswa.length} siswa`} tombol={<Tombol judul={belumBuka ? `Absen siswa dibuka ${jamTitik(bukaUtama)}` : "Absen siswa"} nonaktif={belumBuka} onPress={() => buka(utama)} />} />
      : jadwal.some(j => j.antre?.galat) ? <KartuUtama ket={{ jenis: "merah", teks: "Perlu diperbaiki" }} judul="Ada absen yang ditolak" sub="Buka yang bertanda Perbaiki di bawah." />
      : menunggu > 0 ? <KartuUtama ket={{ jenis: "emas", teks: "Menunggu dikirim" }} judul="Isian tersimpan di HP" sub={`${menunggu} isian akan dikirim otomatis saat koneksi tersedia.`} />
      : semuaTerisi && pagiTerkirim ? <KartuUtama ket={{ jenis: "ok", teks: "Selesai" }} judul="Tugas hari ini beres" sub={`${jadwal.length} absen kelas sudah diterima server.`} />
      : jadwal.length ? <KartuUtama ket={{ jenis: "abu", teks: "Memeriksa status" }} judul="Status pengiriman sedang dimuat" sub="Tarik layar ke bawah untuk memuat ulang." />
      : <KartuUtama ket={{ jenis: "abu", teks: "Tidak ada kelas" }} judul="Kehadiran sudah tercatat" sub="Anda tidak punya jadwal mengajar hari ini." />}
    </View>}

    {offline && <Pesan jenis="antre" teks={data ? "Sedang offline. Menampilkan jadwal yang tersimpan di HP." : "Belum ada jadwal tersimpan di HP. Sambungkan internet untuk memuat jadwal."} />}
    {data && !segar && <Pesan jenis="galat" teks={`Jadwal ini dari ${data.data.tanggalTeks}. Sambungkan internet lalu tarik layar ke bawah untuk memuat jadwal hari ini.`} />}
    {galat && <Pesan jenis="galat" teks={galat} />}
    {!data && (memuat ? <Kerangka baris={4} /> : <Tombol jenis="garis" judul="Muat ulang jadwal" onPress={muat} />)}

    {daftar.length > 0 && <View style={s.bagian}>
      <Judul kecil>{!segar ? "Jadwal tersimpan" : utama ? "Kelas lainnya" : "Jadwal hari ini"}</Judul>
      <KartuDaftar>{daftar.map((j, i) => {
        const mulai = jamTitik(rentangWaktu(j.waktu)[0]);
        const ket = j.antre?.galat ? <Ket jenis="merah" teks="Perbaiki" /> : j.antre ? <Ket jenis="emas" teks="Di HP" />
          : j.keadaan === "TERISI" ? <Ket jenis="ok" teks="Terkirim" /> : j.keadaan === "LEWAT" ? <Ket jenis="merah" teks="Belum diisi" />
          : j.keadaan === "BERJALAN" ? <Ket jenis="emas" teks="Berjalan" />
          : <Ionicons name="chevron-forward" size={20} color={W.redup} />;
        const status = j.antre?.galat ? "perlu diperbaiki" : j.antre ? "tersimpan di HP" : ketWaktu(j, j.keadaan, kini).teks;
        return <View key={j.id} testID={`jadwal-${j.id}`}><BarisDaftar akhir={i === daftar.length - 1} judul={`${singkatMapel(j.mapel.nama)}, kelas ${j.kelas.nama}`}
          sub={`Jam ${teksJam(j.jamMulai, j.jamSelesai)}${mulai ? `, mulai ${mulai}` : ""}`} kanan={ket} onPress={() => buka(j)}
          label={`${j.mapel.nama}, kelas ${j.kelas.nama}, jam ${teksJam(j.jamMulai, j.jamSelesai)}, ${status}`} /></View>;
      })}</KartuDaftar>
    </View>}

    {segar && <View style={s.bagian}>
      {pagiSelesai && <Judul kecil>Kehadiran Anda</Judul>}
      <KartuDaftar>
        {/* Belum absen sudah ditampilkan di kartu utama */}
        {pagiSelesai && <BarisDaftar onPress={keAbsen} kanan={absen ? <Ket jenis="ok" teks="Tercatat" /> : pagi ? <Ket jenis={pagi.galat ? "merah" : "emas"} teks={pagi.galat ? "Perbaiki" : "Di HP"} /> : pagiSelesai ? <Ket jenis="ok" teks="Terkirim" /> : <Ket jenis="emas" teks="Belum" />}
          judul={absen ? `${LABEL_STATUS_GURU[absen.status]}, ${jamTitik(jamDiZona(zona, absen.waktuMasuk))}` : pagi?.galat ? "Absen ditolak" : pagiSelesai ? "Absen pagi" : "Belum absen pagi"}
          sub={absen?.jarakMeter != null ? `${absen.jarakMeter} meter dari titik absen` : absen?.keterangan ?? (pagi && !pagi.galat ? "Dikirim otomatis saat ada internet" : "Ketuk untuk membuka")} />}
        <BarisDaftar akhir judul="Guru pengganti" sub="Lihat kelas yang perlu digantikan" kanan={<Ionicons name="chevron-forward" size={20} color={W.redup} />} onPress={() => router.push("/pengganti")} />
      </KartuDaftar>
    </View>}
  </Layar>;
}

const s = StyleSheet.create({
  hero: { marginHorizontal: -16, marginTop: -16, paddingTop: 10, paddingHorizontal: 18, paddingBottom: 22, gap: 16 },
  atas: { flexDirection: "row", alignItems: "center", gap: 12 },
  akun: { width: 44, height: 44, borderRadius: 22, backgroundColor: W.emas, alignItems: "center", justifyContent: "center" },
  utama: { padding: 18, gap: 12, borderRadius: 22, elevation: 5, shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  bagian: { gap: 8, marginTop: 8 },
});
