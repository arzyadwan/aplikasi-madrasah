import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TombolTanggal, useTanggalTab } from "@/components/ganti-tanggal";
import { Ket, WARNA_SISWA } from "@/components/jam";
import { Judul, Kartu, Layar, Masukan, NavTanggal, Pesan, T, Tombol, W } from "@/components/ui";
import { BarisDaftar, getar, HeroSub, KartuDaftar, Kerangka, LatarStatus } from "@/components/v2";
import { minta } from "@/lib/api";
import { konfirmasi } from "@/lib/konfirmasi";
import { aturBelumDiperiksa } from "@/lib/lencana";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type ItemJurnal, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, teksJam } from "@/lib/waktu";

const RINGKAS = 3;
const namaGuru = (j: ItemJurnal) => j.guru.split(",")[0];
/** "Ahmad" atau "Ahmad, Fikih" bila pengganti mengajarkan mapel lain */
const yangDiganti = (j: ItemJurnal) => `${j.menggantikan!.split(",")[0]}${j.mapelSemula ? `, ${singkatMapel(j.mapelSemula)}` : ""}`;
const teksRekap = (j: ItemJurnal) => (["S", "I", "A"] as const).filter(k => j.rekap[k]).map(k => `${j.rekap[k]} ${LABEL_STATUS_SISWA[k].toLowerCase()}`).join(", ");
/** Ada ketidakhadiran, catatan kejadian, atau guru pengganti: kepala perlu membacanya satu per satu. */
const perluDibaca = (j: ItemJurnal) => !!teksRekap(j) || !!j.catatan || !!j.menggantikan;

export default function Jurnal() {
  const { pengguna } = useSaya();
  const { tanggal, setTanggal, hariIni, terbuka, setTerbuka, dituju, buka } = useTanggalTab();
  const { data, galat, memuat, muat } = useMuat<{ jurnal: ItemJurnal[] }>(`/api/m/jurnal?tanggal=${tanggal}`);
  useSegarkan(muat);
  const kepala = pengguna.peran === "KEPALA";
  // Dari papan: langsung buka catatan pelajaran yang dipilih
  const [dibuka, setDibuka] = useState<string | null>(dituju);
  useEffect(() => { setDibuka(dituju); }, [dituju, buka]);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [semuaHadir, setSemuaHadir] = useState(false);
  const [bukaSudah, setBukaSudah] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: "ok" | "galat"; teks: string } | null>(null);
  const kunci = useRef(false);

  const jurnal = data?.jurnal ?? [];
  const belum = jurnal.filter(j => !j.diperiksa);
  const sudah = jurnal.filter(j => j.diperiksa);
  const dibaca = belum.filter(perluDibaca);
  const hadir = belum.filter(j => !perluDibaca(j));
  const hadirTampil = semuaHadir || hadir.length <= RINGKAS + 1 ? hadir : hadir.slice(0, RINGKAS);
  const jumlahBelum = data && tanggal === hariIni ? belum.length : null;
  useEffect(() => { if (jumlahBelum != null) aturBelumDiperiksa(jumlahBelum); }, [jumlahBelum]);

  const kirim = async (ids: string[], catatan: string | null = null, batal = false) => {
    await minta("/api/m/jurnal", { body: { ids, catatan, batal } });
    getar("sukses");
    muat();
  };

  async function tandai(j: ItemJurnal) {
    if (kunci.current) return;
    kunci.current = true;
    setSibuk(j.id);
    setPesan(null);
    try { await kirim([j.id]); }
    catch (e) { setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi." }); }
    finally { kunci.current = false; setSibuk(null); }
  }

  async function tandaiHadir() {
    if (kunci.current) return;
    kunci.current = true;
    const ids = hadir.map(j => j.id);
    try {
      if (!await konfirmasi("Tandai diperiksa", `${ids.length} catatan yang semua siswanya hadir akan ditandai sudah diperiksa.`, "Tandai")) return;
      setSibuk("semua");
      setPesan(null);
      for (let i = 0; i < ids.length; i += 200) await kirim(ids.slice(i, i + 200));
      setPesan({ jenis: "ok", teks: `${ids.length} catatan ditandai sudah diperiksa.` });
    } catch (e) {
      setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi." });
      muat();
    } finally { kunci.current = false; setSibuk(null); }
  }

  const ubahTanggal = (t: string) => { setTanggal(t); setPesan(null); setSemuaHadir(false); setBukaSudah(false); };
  const judul = !data ? "Periksa catatan" : belum.length ? `${belum.length} belum diperiksa` : jurnal.length ? "Semua sudah diperiksa" : "Belum ada catatan";

  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <Layar segarkan={muat} memuat={memuat}>
      <HeroSub tanpaKembali judul={judul} sub={formatTanggal(tanggal).replace(/ \d{4}$/, "")}
        kanan={<TombolTanggal tanggal={tanggal} terbuka={terbuka} onPress={() => setTerbuka(!terbuka)} />} />
      {terbuka && <NavTanggal tanggal={tanggal} teks={formatTanggal(tanggal)} maks={hariIni} onUbah={ubahTanggal} />}
      {pesan && <Pesan {...pesan} />}
      {memuat && !data && <Kerangka baris={5} />}
      {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
      {data && !jurnal.length && <Kartu><T redup>Catatan muncul di sini setelah guru mengirim absen dan materi.</T></Kartu>}

      {dibaca.length > 0 && <View style={s.bagian}>
        <Judul kecil>Perlu dibaca</Judul>
        <KartuDaftar>{dibaca.map((j, i) => <BarisPenting key={j.id} j={j} akhir={i === dibaca.length - 1} sibuk={sibuk === j.id} onBuka={() => setDibuka(j.id)} onTandai={kepala ? () => void tandai(j) : undefined} />)}</KartuDaftar>
      </View>}
      {hadir.length > 0 && <View style={s.bagian}>
        <Judul kecil>Semua siswa hadir</Judul>
        <KartuDaftar>
          {hadirTampil.map((j, i) => <BarisRingkas key={j.id} j={j} akhir={i === hadir.length - 1} onBuka={() => setDibuka(j.id)} />)}
          {hadirTampil.length < hadir.length && <BarisDaftar akhir judul={`${hadir.length - hadirTampil.length} catatan lainnya`} sub="Ketuk untuk melihat" onPress={() => setSemuaHadir(true)} kanan={<Ionicons name="chevron-down" size={20} color={W.redup} />} />}
        </KartuDaftar>
        {kepala && <Tombol jenis="garis" judul={`Tandai ${hadir.length} catatan ini diperiksa`} memuat={sibuk === "semua"} onPress={() => void tandaiHadir()} />}
      </View>}
      {sudah.length > 0 && <View style={s.bagian}>
        <Judul kecil>Sudah diperiksa</Judul>
        <KartuDaftar>
          <BarisDaftar akhir={!bukaSudah} judul={`${sudah.length} catatan`} sub={bukaSudah ? "Ketuk untuk menutup" : "Ketuk untuk melihat"} onPress={() => setBukaSudah(!bukaSudah)} kanan={<Ionicons name={bukaSudah ? "chevron-up" : "chevron-down"} size={20} color={W.redup} />} />
          {bukaSudah && sudah.map((j, i) => <BarisRingkas key={j.id} j={j} akhir={i === sudah.length - 1} onBuka={() => setDibuka(j.id)} />)}
        </KartuDaftar>
      </View>}
    </Layar>
    <LatarStatus />
    <SheetJurnal key={dibuka} j={jurnal.find(x => x.id === dibuka) ?? null} kepala={kepala} onTutup={() => setDibuka(null)}
      onPeriksa={async (id, catatan, batal) => { await kirim([id], catatan, batal); setDibuka(null); }} />
  </View>;
}

function BarisPenting({ j, akhir, sibuk, onBuka, onTandai }: { j: ItemJurnal; akhir: boolean; sibuk: boolean; onBuka: () => void; onTandai?: () => void }) {
  const rekap = teksRekap(j);
  const judul = `${j.kelas}, ${singkatMapel(j.mapel)}`;
  return <View style={[s.penting, !akhir && s.garis]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${judul}, ${namaGuru(j)}. ${j.materi}. ${rekap}`} accessibilityHint="Buka rincian catatan" onPress={onBuka}
      style={({ pressed }) => [{ flex: 1, minWidth: 0, gap: 2, paddingVertical: 12 }, pressed && { opacity: 0.7 }]}>
      <T berat={700} ukuran={15}>{judul}</T>
      <T ukuran={13} redup>{namaGuru(j)}{j.menggantikan ? `, menggantikan ${yangDiganti(j)}` : ""}</T>
      <T numberOfLines={2} ukuran={14}>{j.materi}</T>
      {!!rekap && <T tebal ukuran={13} style={{ color: W.merah }}>{rekap}</T>}
      {!!j.catatan && <T numberOfLines={2} tebal ukuran={13} style={{ color: W.merah }}>Catatan: {j.catatan}</T>}
    </Pressable>
    {onTandai && <Pressable accessibilityRole="button" accessibilityLabel={`Tandai ${judul} sudah diperiksa`} accessibilityState={{ busy: sibuk, disabled: sibuk }} disabled={sibuk} onPress={onTandai} style={s.centang}>
      {sibuk ? <ActivityIndicator color={W.utama} /> : <Ionicons name="checkmark" size={24} color={W.utama} />}
    </Pressable>}
  </View>;
}

function BarisRingkas({ j, akhir, onBuka }: { j: ItemJurnal; akhir: boolean; onBuka: () => void }) {
  return <BarisDaftar akhir={akhir} judul={`${j.kelas}, ${singkatMapel(j.mapel)}`} sub={`${namaGuru(j)}. ${j.materi}`} onPress={onBuka} kanan={<Ionicons name="chevron-forward" size={20} color={W.redup} />} />;
}

function SheetJurnal({ j, kepala, onTutup, onPeriksa }: {
  j: ItemJurnal | null; kepala: boolean; onTutup: () => void; onPeriksa: (id: string, catatan: string | null, batal: boolean) => Promise<void>;
}) {
  const { bottom } = useSafeAreaInsets();
  const [catatan, setCatatan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  async function simpan(batal: boolean) {
    if (!j || sibuk) return;
    setSibuk(true);
    setGalat(null);
    try { await onPeriksa(j.id, catatan.trim() || null, batal); }
    catch (e) { setGalat(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi."); setSibuk(false); }
  }
  return <Modal visible={!!j} transparent animationType="slide" onRequestClose={onTutup} statusBarTranslucent>
    {j && <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: "rgba(18,33,28,0.45)" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Tutup rincian" style={{ flex: 1, minHeight: 60 }} onPress={onTutup} />
      <View style={[s.sheet, { paddingBottom: bottom + 16 }]}>
        <ScrollView contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
          <View>
            <T accessibilityRole="header" berat={800} ukuran={20}>{j.kelas}, {singkatMapel(j.mapel)}</T>
            <T redup>{namaGuru(j)}, jam {teksJam(j.jamMulai, j.jamSelesai)}</T>
            {!!j.menggantikan && <T tebal style={{ color: W.kuning }}>Menggantikan {yangDiganti(j)}</T>}
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>{(["H", "S", "I", "A"] as StatusSiswa[]).map(k => {
            const ada = j.rekap[k] > 0;
            return <View key={k} accessible accessibilityLabel={`${j.rekap[k]} ${LABEL_STATUS_SISWA[k]}`} style={[s.rekap, { backgroundColor: ada ? WARNA_SISWA[k].latar : W.latar }]}>
              <T berat={800} ukuran={18} style={{ color: ada ? WARNA_SISWA[k].teks : W.redup }}>{j.rekap[k]}</T>
              <T tebal ukuran={13} style={{ color: ada ? WARNA_SISWA[k].teks : W.redup }}>{LABEL_STATUS_SISWA[k]}</T>
            </View>;
          })}</View>
          {j.tidakHadir.length > 0 && <View>{j.tidakHadir.map((x, i) => <BarisDaftar key={i} akhir={i === j.tidakHadir.length - 1} judul={x.nama} sub={x.keterangan ?? "Tanpa keterangan"}
            kanan={x.status === "H" ? undefined : <Ket jenis={x.status} teks={LABEL_STATUS_SISWA[x.status]} />} />)}</View>}
          <View style={{ gap: 2 }}><T tebal ukuran={13} redup>Materi</T><T ukuran={15}>{j.materi}</T></View>
          {!!j.kd && <View style={{ gap: 2 }}><T tebal ukuran={13} redup>KD</T><T ukuran={15}>{j.kd}</T></View>}
          {!!j.catatan && <View style={{ gap: 2 }}><T tebal ukuran={13} redup>Catatan guru</T><T ukuran={15}>{j.catatan}</T></View>}
          {!!j.catatanKepala && <Pesan jenis="info" teks={`Catatan kepala: ${j.catatanKepala}`} />}
          {j.diperiksa && !!j.diperiksaOleh && <T redup ukuran={13}>Diperiksa {j.diperiksaOleh.split(",")[0]}</T>}
          {kepala && !j.diperiksa && <Masukan label="Catatan untuk guru, boleh kosong" multiline value={catatan} onChangeText={setCatatan} />}
          {galat && <Pesan jenis="galat" teks={galat} />}
          {kepala && (j.diperiksa ? <Tombol jenis="garis" judul="Batalkan tanda diperiksa" memuat={sibuk} onPress={() => void simpan(true)} />
            : <Tombol judul="Tandai diperiksa" memuat={sibuk} onPress={() => void simpan(false)} />)}
          <Tombol jenis="garis" judul="Tutup" onPress={onTutup} />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>}
  </Modal>;
}

const s = StyleSheet.create({
  bagian: { gap: 8, marginTop: 8 },
  penting: { flexDirection: "row", alignItems: "center", gap: 10 },
  garis: { borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
  centang: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, borderColor: W.utama, alignItems: "center", justifyContent: "center" },
  sheet: { flexShrink: 1, maxHeight: "88%", backgroundColor: W.putih, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
  rekap: { flex: 1, minHeight: 60, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
