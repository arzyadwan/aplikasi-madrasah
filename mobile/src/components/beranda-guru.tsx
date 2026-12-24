import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ket, type JenisKet } from "@/components/jam";
import { FotoAman } from "@/components/foto-aman";
import { StatusSinkron } from "@/components/status-sinkron";
import { Judul, Kartu, Layar, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, KartuDaftar, Kerangka } from "@/components/v2";
import { useAntrean, useBuktiAbsen } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { singkatMapel } from "@/lib/nama";
import { useSegarkan } from "@/lib/muat";
import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type ItemJadwal, type KeadaanJadwal } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, keadaanJadwal, rentangWaktu, tanggalDiZona } from "@/lib/waktu";

/** Satu sebutan dan warna status pelajaran untuk Beranda dan Jadwal. */
function statusPelajaran(j: ItemJadwal & { keadaan: KeadaanJadwal; antre?: { galat?: string } }): { jenis: JenisKet; teks: string } {
  if (j.antre) return j.antre.galat ? { jenis: "merah", teks: "Perlu diperbaiki" } : { jenis: "emas", teks: "Menunggu dikirim" };
  if (j.pertemuan?.diperiksa) return { jenis: "abu", teks: "Terkunci" };
  if (j.keadaan === "TERISI") return { jenis: "ok", teks: "Sudah diisi" };
  if (j.keadaan === "BERJALAN") return { jenis: "ok", teks: "Sedang berlangsung" };
  if (j.keadaan === "LEWAT") return { jenis: "emas", teks: "Belum diisi" };
  return { jenis: "abu", teks: "Mendatang" };
}

export function BerandaGuru({ hanyaJadwal = false }: { hanyaJadwal?: boolean }) {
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
  const libur = segar ? data?.data.libur ?? null : null;
  const pagiTerkirim = !!absen || (!!tanggal && bukti === tanggal);
  const jadwal = (data?.data.jadwal ?? []).filter(j => j.milikSaya).sort((a, b) => a.jamMulai - b.jamMulai).map(j => ({
    ...j, antre: isian.get(j.id), keadaan: keadaanJadwal(!!j.pertemuan, j.waktu, segar ? kini : "00:00"),
  }));
  const buka = (j: (typeof jadwal)[number]) => router.push({ pathname: "/isi/[jadwalId]", params: j.antre?.galat ? { jadwalId: j.id, antreanId: j.antre.id } : { jadwalId: j.id } });
  const keAbsen = () => router.push("/absen");
  const peran = pengguna.kelasWali[0];
  const waktuAbsen = absen ? jamTitik(jamDiZona(zona, absen.waktuMasuk)) : null;
  const pintasan = [
    { label: "Mulai Absen", ikon: "calendar-outline", buka: keAbsen },
    { label: "Buku Nilai", ikon: "book-outline", buka: () => router.navigate("/nilai") },
    { label: "Pengganti", ikon: "swap-horizontal-outline", buka: () => router.navigate("/pengganti") },
    { label: "Rekap", ikon: "list-outline", buka: () => router.navigate("/buku") },
  ] as const;

  const daftarJadwal = <>
    {offline && <Pesan jenis="antre" teks={data ? "Sedang offline. Menampilkan jadwal yang tersimpan di HP." : "Belum ada jadwal tersimpan di HP."} />}
    {data && !segar && <Pesan jenis="antre" teks={`Jadwal tersimpan dari ${data.data.tanggalTeks}.`} />}
    {galat && <Pesan jenis="galat" teks={galat} />}
    {!data && (memuat ? <Kerangka baris={4} /> : <Tombol jenis="garis" judul="Muat ulang jadwal" onPress={muat} />)}
    {data && <View style={s.bagian}>
      {!hanyaJadwal && <View style={s.atas}><Judul kecil>{segar ? "Jadwal Hari Ini" : "Jadwal tersimpan"}</Judul><T redup ukuran={12}>{jadwal.length} pertemuan</T></View>}
      <KartuDaftar>{jadwal.length ? jadwal.map((j, i) => {
        const ket = statusPelajaran(j);
        const [mulai, selesai] = rentangWaktu(j.waktu);
        if (hanyaJadwal) {
          const sedang = segar && j.keadaan === "BERJALAN" && !j.antre;
          const terkunci = !j.antre && j.pertemuan?.diperiksa;
          const status = terkunci ? "Sudah diisi · Terkunci" : ket.teks;
          const warna = { ok: W.utamaTua, emas: W.kuning, merah: W.merah, abu: W.redup }[ket.jenis as "ok" | "emas" | "merah" | "abu"];
          return <Pressable key={j.id} accessibilityRole="button" onPress={() => buka(j)}
            accessibilityLabel={`${jamTitik(mulai)} · ${j.kelas.nama} · ${j.mapel.nama} · ${status}`}
            style={[s.barisJadwal, i < jadwal.length - 1 && { borderBottomWidth: 1 }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <T ukuran={13} redup>{jamTitik(mulai)} · {j.kelas.nama}</T>
              <T berat={700} ukuran={16}>{singkatMapel(j.mapel.nama)}</T>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Ionicons name={terkunci ? "lock-closed-outline" : "ellipse"} size={terkunci ? 13 : 7} color={warna} />
                <T ukuran={12} style={{ color: warna }}>{status}</T>
              </View>
            </View>
            {sedang ? <View style={s.aksi}><T tebal ukuran={12} style={{ color: W.putih }}>Absen &amp; Jurnal</T></View>
              : <Ionicons name="chevron-forward" size={17} color={W.redup} />}
          </Pressable>;
        }
        return <BarisDaftar key={j.id} akhir={i === jadwal.length - 1} judul={`${j.kelas.nama} · ${singkatMapel(j.mapel.nama)}`}
          sub={`${jamTitik(mulai)}–${jamTitik(selesai)}`} onPress={() => buka(j)} kanan={segar && j.keadaan === "BERJALAN" && !j.antre ? <View style={s.aksi}><T tebal ukuran={12} style={{ color: W.putih }}>Absen &amp; Jurnal</T></View> : <Ket {...ket} />} />;
      }) : <View style={{ padding: 14 }}><T redup>{libur ? `Hari ini libur: ${libur}.` : "Tidak ada jadwal mengajar."}</T></View>}</KartuDaftar>
    </View>}
  </>;

  if (hanyaJadwal) return <Layar segarkan={muat} memuat={memuat}>
    <T accessibilityRole="header" berat={800} ukuran={21}>Jadwal Hari Ini</T>
    <T redup ukuran={13}>{formatTanggal(hari)} · {zona === "Asia/Makassar" ? "WITA" : zona === "Asia/Jayapura" ? "WIT" : "WIB"}</T>
    {daftarJadwal}
  </Layar>;

  return <Layar segarkan={muat} memuat={memuat}>
    <View style={s.atas}>
      <View style={{ flex: 1 }}>
        <T accessibilityRole="header" berat={800} ukuran={20}>{NAMA_APLIKASI}</T>
        <T redup ukuran={12}>{NAMA_SEKOLAH}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Buka akun" onPress={() => router.navigate("/akun")} style={s.akun}>
        <Ionicons name="person-circle-outline" size={23} color={W.teks} />
      </Pressable>
    </View>
    <View style={s.peran}>
      <T tebal ukuran={13} style={s.aktif}>Guru Mapel</T>
      {peran && <Pressable accessibilityRole="button" onPress={() => router.navigate("/kelas")} style={s.peranTombol}>
        <T redup ukuran={13}>Wali Kelas</T>
      </Pressable>}
      <T redup ukuran={12} style={{ marginLeft: "auto", textAlign: "right" }}>{data?.data.tanggalTeks ?? formatTanggal(hari)}</T>
    </View>
    <StatusSinkron kartu />
    <Kartu style={s.absen}>
      <View style={s.atas}>
        <Judul kecil>Absen Pagi</Judul>
        <Ket jenis={pagiTerkirim ? "ok" : pagi?.galat ? "merah" : libur && !pagi ? "abu" : "emas"} teks={pagiTerkirim ? "Terkirim" : pagi?.galat ? "Perlu diperbaiki" : pagi ? "Menunggu dikirim" : libur ? "Tidak wajib" : "Belum absen"} />
      </View>
      {absen && <Pressable accessibilityRole="button" accessibilityLabel="Lihat bukti absen pagi" onPress={keAbsen} style={s.atas}>
        <View style={{ flex: 1 }}>
          {!!waktuAbsen && <T berat={800} ukuran={28}>{waktuAbsen} <T tebal ukuran={14}>{zona === "Asia/Makassar" ? "WITA" : zona === "Asia/Jayapura" ? "WIT" : "WIB"}</T></T>}
          <T redup ukuran={13}>{absen.dalamRadius === false ? "Di luar radius" : LABEL_STATUS_GURU[absen.status]}{absen.jarakMeter != null ? ` · ${absen.jarakMeter} m dari titik absen` : ""}</T>
        </View>
        {absen.adaFoto && <FotoAman absenId={absen.id} label="Foto absen" style={{ width: 54, height: 54, borderRadius: 8 }} />}
      </Pressable>}
      {libur && !pagiTerkirim && !pagi && <T redup ukuran={13}>Hari ini libur: {libur}. Tetap bisa absen jika datang ke madrasah.</T>}
      {segar && !pagiTerkirim && (!pagi || pagi.galat) && <Tombol jenis={libur && !pagi ? "garis" : undefined} judul={pagi?.galat ? "Perbaiki absen" : "Absen sekarang"} onPress={keAbsen} />}
    </Kartu>
    <View style={s.bagian}>
      <T tebal ukuran={12}>AKSES CEPAT</T>
      <View style={s.pintasan}>
        {pintasan.map(x => <Pressable accessibilityRole="button" key={x.label} style={s.akses} onPress={x.buka}>
          <View style={s.ikon}><Ionicons name={x.ikon} size={22} color={W.teks} /></View>
          <T ukuran={12} style={{ textAlign: "center" }}>{x.label}</T>
        </Pressable>)}
      </View>
    </View>
    {daftarJadwal}
  </Layar>;
}

const s = StyleSheet.create({
  atas: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  akun: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  peran: { flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderColor: W.garis },
  aktif: { color: W.utamaTua, paddingVertical: 10, borderBottomWidth: 2, borderColor: W.utama },
  peranTombol: { minHeight: 44, justifyContent: "center" },
  absen: { padding: 14, gap: 7 },
  bagian: { gap: 10, marginTop: 6 },
  pintasan: { flexDirection: "row", gap: 8 },
  barisJadwal: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, borderColor: W.garis },
  aksi: { backgroundColor: W.utama, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 7 },
  akses: { flex: 1, alignItems: "stretch", gap: 5 },
  ikon: { height: 48, alignItems: "center", justifyContent: "center", borderRadius: 9, borderWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
});
