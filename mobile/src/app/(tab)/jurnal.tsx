import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TombolTanggal, useTanggalTab } from "@/components/ganti-tanggal";
import { Ket } from "@/components/jam";
import { Kartu, Layar, Masukan, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, getar, HeroSub, KartuDaftar, Kerangka } from "@/components/v2";
import { minta } from "@/lib/api";
import { konfirmasi } from "@/lib/konfirmasi";
import { aturBelumDiperiksa } from "@/lib/lencana";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type ItemJurnal } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

const RINGKAS = 20;
const takPutus = (teks: string) => teks.replace(/\s+/g, "\u00A0");
const namaGuru = (j: ItemJurnal) => j.guru.split(",")[0];
/** "Ahmad" atau "Ahmad, Fikih" bila pengganti mengajarkan mapel lain */
const yangDiganti = (j: ItemJurnal) => `${j.menggantikan!.split(",")[0]}${j.mapelSemula ? `, ${singkatMapel(j.mapelSemula)}` : ""}`;
const teksRekap = (j: ItemJurnal) => (["S", "I", "A"] as const).filter(k => j.rekap[k]).map(k => `${j.rekap[k]} ${LABEL_STATUS_SISWA[k].toLowerCase()}`).join(", ");
/** Ada ketidakhadiran, catatan kejadian, atau guru pengganti: kepala perlu membacanya satu per satu. */
const perluDibaca = (j: ItemJurnal) => !!teksRekap(j) || !!j.catatan || !!j.menggantikan;

export default function Jurnal() {
  const { pengguna } = useSaya();
  const { tanggal, setTanggal, hariIni, terbuka, setTerbuka, dituju, buka } = useTanggalTab();
  const tunggu = useMuat<{ jurnal: ItemJurnal[]; total: number }>("/api/m/jurnal?tunggu=1");
  const harian = useMuat<{ jurnal: ItemJurnal[] }>(`/api/m/jurnal?tanggal=${tanggal}`);
  const { muat: muatTunggu } = tunggu;
  const { muat: muatHarian } = harian;
  const muat = useCallback(() => { muatTunggu(); muatHarian(); }, [muatTunggu, muatHarian]);
  useSegarkan(muat);
  const kepala = pengguna.peran === "KEPALA";
  // Dari papan: langsung buka catatan pelajaran yang dipilih
  const [dibuka, setDibuka] = useState<string | null>(dituju);
  useEffect(() => { setDibuka(dituju); }, [dituju, buka]);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [semua, setSemua] = useState(false);
  const [bukaSudah, setBukaSudah] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: "ok" | "galat"; teks: string } | null>(null);
  const kunci = useRef(false);

  const { data, galat, memuat } = bukaSudah ? harian : tunggu;
  const belum = tunggu.data?.jurnal ?? [];
  const total = tunggu.data?.total;
  const sudah = harian.data?.jurnal.filter(j => j.diperiksa) ?? [];
  // Terbaru dulu; dalam satu tanggal yang perlu dibaca didahulukan
  const urut = [...belum].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || Number(perluDibaca(b)) - Number(perluDibaca(a)));
  const hadir = belum.filter(j => !perluDibaca(j));
  const tampil = bukaSudah ? sudah : semua || urut.length <= RINGKAS + 1 ? urut : urut.slice(0, RINGKAS);
  const sisa = bukaSudah ? 0 : urut.length - tampil.length;
  const kelompok = [...new Set(tampil.map(j => j.tanggal))].map(t => ({ tanggal: t, isi: tampil.filter(j => j.tanggal === t) }));
  useEffect(() => { if (total != null) aturBelumDiperiksa(total); }, [total]);

  const kirim = async (ids: string[], catatan: string | null = null, batal = false) => {
    await minta("/api/m/jurnal", { body: { ids, catatan, batal } });
    getar("sukses");
    muat();
  };

  async function tandaiHadir() {
    if (kunci.current) return;
    kunci.current = true;
    const ids = hadir.map(j => j.id);
    try {
      if (!await konfirmasi("Tandai diperiksa", `${ids.length} jurnal dari semua tanggal, yang semua siswanya hadir dan tanpa catatan, akan ditandai sudah diperiksa.`, "Tandai")) return;
      setSibuk("semua");
      setPesan(null);
      for (let i = 0; i < ids.length; i += 200) await kirim(ids.slice(i, i + 200));
      setPesan({ jenis: "ok", teks: `${ids.length} jurnal ditandai sudah diperiksa.` });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi." });
      muat();
    } finally { kunci.current = false; setSibuk(null); }
  }

  const ubahTanggal = (t: string) => { setTanggal(t); setPesan(null); };

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <StatusBar style="dark" />
    <Layar penuh segarkan={muat} memuat={memuat}>
      <HeroSub terang tanpaKembali judul="Pemeriksaan Jurnal" sub={bukaSudah ? formatTanggal(tanggal) : "Semua tanggal"}
        kanan={bukaSudah ? <TombolTanggal tanggal={tanggal} terbuka={terbuka} onPress={() => setTerbuka(!terbuka)} /> : undefined} />
      <View accessibilityRole="tablist" style={s.tabBar}>
        {([false, true] as const).map(selesai => <Pressable key={String(selesai)} accessibilityRole="tab"
          accessibilityState={{ selected: bukaSudah === selesai }} onPress={() => { setBukaSudah(selesai); setPesan(null); }}
          style={[s.tab, bukaSudah === selesai && s.tabAktif]}>
          <T tebal={bukaSudah === selesai} style={{ color: bukaSudah === selesai ? W.utamaTua : W.redup }}>
            {selesai ? "Selesai" : `Perlu Diperiksa${total == null ? "" : ` (${total})`}`}
          </T>
        </Pressable>)}
      </View>
      {bukaSudah && terbuka && <NavTanggal tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={ubahTanggal} />}
      {pesan && <Pesan {...pesan} />}
      {memuat && !data && <Kerangka baris={5} />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
      {data && !tampil.length && <Kartu><T redup>{bukaSudah ? "Belum ada jurnal yang selesai diperiksa pada tanggal ini." : "Tidak ada jurnal yang menunggu pemeriksaan."}</T></Kartu>}
      {kelompok.map(k => <Fragment key={k.tanggal}>
        {!bukaSudah && <T tebal ukuran={14} style={{ marginTop: 6 }}>{formatTanggal(k.tanggal)}</T>}
        <KartuDaftar>{k.isi.map((j, i) => {
          const pelajaran = `${takPutus(j.kelas)} · ${singkatMapel(j.mapel)}`;
          const rekap = `${j.rekap.H} H${teksRekap(j) ? ` · ${teksRekap(j)}` : ""}`;
          return <BarisDaftar key={j.id} akhir={i === k.isi.length - 1}
            judul={namaGuru(j)} sub={`${pelajaran}\nJam ${teksJam(j.jamMulai, j.jamSelesai)} · ${rekap}`}
            label={`${namaGuru(j)}, ${pelajaran}. ${j.materi}. ${rekap}`} onPress={() => setDibuka(j.id)}
            kanan={<T tebal ukuran={12} style={{ color: j.diperiksa ? W.utamaTua : W.kuning }}>{j.diperiksa ? "● Diperiksa" : "● Menunggu"}</T>} />;
        })}</KartuDaftar>
      </Fragment>)}
      {sisa > 0 && <Tombol jenis="garis" judul={`Lihat ${sisa} jurnal lainnya`} onPress={() => setSemua(true)} />}
      {!bukaSudah && !sisa && total != null && total > belum.length && <T redup ukuran={13} style={{ textAlign: "center" }}>Menampilkan {belum.length} jurnal terbaru dari {total}.</T>}
      {!bukaSudah && kepala && !!hadir.length && <Tombol jenis="garis" judul={`Tandai ${hadir.length} jurnal dengan semua siswa hadir`}
        memuat={sibuk === "semua"} onPress={() => void tandaiHadir()} />}
    </Layar>
    <SheetJurnal key={dibuka} j={[...belum, ...(harian.data?.jurnal ?? [])].find(x => x.id === dibuka) ?? null} kepala={kepala} onTutup={() => setDibuka(null)}
      onPeriksa={async (id, catatan, batal) => {
        await kirim([id], catatan, batal);
        setPesan({ jenis: "ok", teks: batal ? "Pemeriksaan dibatalkan." : "Jurnal ditandai Diperiksa." });
        setDibuka(null);
      }} />
  </View>;
}

function SheetJurnal({ j, kepala, onTutup, onPeriksa }: {
  j: ItemJurnal | null; kepala: boolean; onTutup: () => void; onPeriksa: (id: string, catatan: string | null, batal: boolean) => Promise<void>;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const [catatan, setCatatan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const menyimpan = useRef(false);
  async function simpan(batal: boolean) {
    if (!j || menyimpan.current) return;
    menyimpan.current = true;
    setSibuk(true);
    setGalat(null);
    try {
      if (batal && !await konfirmasi(
        "Batalkan pemeriksaan?",
        "Status Diperiksa akan dihapus. Hak edit guru tetap mengikuti tanggal dan kepemilikan jurnal.",
        "Ya, batalkan",
      )) return;
      await onPeriksa(j.id, catatan.trim() || null, batal);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi.");
    } finally {
      menyimpan.current = false;
      setSibuk(false);
    }
  }
  return <Modal visible={!!j} animationType="slide" onRequestClose={() => { if (!sibuk) onTutup(); }} statusBarTranslucent>
    {j && <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: W.latar, paddingTop: top }}>
      <StatusBar style="dark" />
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup rincian" onPress={onTutup} disabled={sibuk} style={s.kembali}>
          <Ionicons name="arrow-back" size={22} color={W.teks} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T accessibilityRole="header" berat={800} ukuran={20}>Detail Jurnal</T>
          <T redup ukuran={13}>{j.kelas} · {singkatMapel(j.mapel)} · {namaGuru(j)}</T>
          <T redup ukuran={13}>{formatTanggal(j.tanggal)}</T>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!!j.menggantikan && <T tebal style={{ color: W.kuning }}>Menggantikan {yangDiganti(j)}</T>}
        <Kartu style={{ gap: 10 }}>
          <View style={s.catatan}><T redup ukuran={13}>Materi</T><T>{j.materi}</T></View>
          <View style={s.catatan}><T redup ukuran={13}>Kehadiran</T><T>{j.rekap.H} H · {j.rekap.S} S · {j.rekap.I} I · {j.rekap.A} A</T></View>
          {!!j.kd && <View style={s.catatan}><T redup ukuran={13}>KD / Tujuan Pembelajaran</T><T>{j.kd}</T></View>}
          {!!j.catatan && <View style={s.catatan}><T redup ukuran={13}>Catatan guru</T><T>{j.catatan}</T></View>}
        </Kartu>
        {j.tidakHadir.length > 0 && <KartuDaftar>{j.tidakHadir.map((x, i) => <BarisDaftar key={i} akhir={i === j.tidakHadir.length - 1}
          judul={x.nama} sub={x.keterangan ?? "Tanpa keterangan"}
          kanan={x.status === "H" ? undefined : <Ket jenis={x.status} teks={LABEL_STATUS_SISWA[x.status]} />} />)}</KartuDaftar>}
        {!!j.catatanKepala && <Pesan jenis="info" teks={`Catatan pemeriksa: ${j.catatanKepala}`} />}
        {j.diperiksa ? <Pesan jenis="ok" teks={`Diperiksa${j.diperiksaOleh ? ` oleh ${j.diperiksaOleh.split(",")[0]}` : ""}. Jurnal terkunci untuk guru.`} />
          : <>
            {kepala && <Masukan label="Catatan pemeriksa (opsional)" multiline value={catatan} onChangeText={setCatatan} style={{ minHeight: 90 }} editable={!sibuk} />}
            <View style={s.info}><T redup ukuran={13}>Setelah diperiksa, jurnal terkunci untuk guru.</T></View>
          </>}
        {galat && <Pesan jenis="galat" teks={galat} />}
      </ScrollView>
      {kepala && <View style={[s.footer, { paddingBottom: Math.max(12, bottom) }]}>
        {j.diperiksa ? <Tombol jenis="garis" judul="Batalkan Pemeriksaan" memuat={sibuk} onPress={() => void simpan(true)} />
          : <Tombol judul="Tandai Diperiksa" memuat={sibuk} onPress={() => void simpan(false)} />}
      </View>}
    </KeyboardAvoidingView>}
  </Modal>;
}

const s = StyleSheet.create({
  tabBar: { flexDirection: "row", borderBottomWidth: 1, borderColor: W.garis },
  tab: { flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", borderBottomWidth: 2, borderColor: "transparent" },
  tabAktif: { borderColor: W.utama },
  header: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderBottomWidth: 1, borderColor: W.garis },
  kembali: { width: 44, height: 52, alignItems: "center", justifyContent: "center" },
  catatan: { gap: 4, paddingVertical: 4 },
  info: { borderWidth: 1, borderColor: W.garis, borderRadius: 8, padding: 10 },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
});
