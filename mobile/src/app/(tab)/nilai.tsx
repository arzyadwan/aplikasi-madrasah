import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, BackHandler, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { huruf, Layar, Memuat, Pesan, T, Tombol, W } from "@/components/ui";
import { GalatJaringan, minta } from "@/lib/api";
import { singkatMapel } from "@/lib/nama";
import { pasangPenjaga } from "@/lib/penjaga";
import { KOLOM, formatNilai, nilaiDariTeks, type BukuNilai, type Kolom } from "@/lib/nilai";

type Konteks = { kelasId: string; mapelId: string; semester: string };

function labelSemester(label: string) {
  return label.replace(/^Semester 1 · /, "Ganjil ").replace(/^Semester 2 · /, "Genap ");
}

function dapatDisimpan(teks: string) {
  try {
    nilaiDariTeks(teks);
    return true;
  } catch {
    return false;
  }
}

export default function LayarNilai() {
  const [buku, setBuku] = useState<BukuNilai | null>(null);
  const [kolom, setKolom] = useState<Kolom | "Rekap">("T1");
  const [pilihan, setPilihan] = useState<Konteks | null>(null);
  const [draf, setDraf] = useState<Record<string, Partial<Record<Kolom, string>>>>({});
  const [sibuk, setSibuk] = useState(true);
  const [pesan, setPesan] = useState<{ teks: string; jenis: "ok" | "galat" } | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const [cari, setCari] = useState<string | null>(null);
  const [fokus, setFokus] = useState("");
  const berjalan = useRef(false);
  const masukan = useRef(new Map<string, { focus: () => void }>());
  const { top, bottom } = useSafeAreaInsets();
  const perubahan = Object.entries(draf).flatMap(([siswaId, nilai]) =>
    KOLOM.flatMap(k => nilai[k] === undefined ? [] : [{ siswaId, kolom: k, teks: nilai[k] }]));
  const tidakValid = perubahan.filter(x => !dapatDisimpan(x.teks)).length;
  const jumlahDraf = perubahan.length;
  const adaDraf = jumlahDraf > 0;

  const konfirmasiBuang = useCallback((lanjut: () => void) => {
    if (sibuk) return;
    Alert.alert("Perubahan belum disimpan", `Buang ${jumlahDraf} perubahan nilai?`, [
      { text: "Tetap di halaman", style: "cancel" },
      { text: "Buang perubahan", style: "destructive", onPress: () => { setDraf({}); setPesan(null); lanjut(); } },
    ]);
  }, [jumlahDraf, sibuk]);

  const kembali = () => router.canGoBack() ? router.back() : router.navigate("/");
  useFocusEffect(useCallback(() => {
    if (!adaDraf) return;
    const lepas = pasangPenjaga(konfirmasiBuang);
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => {
      konfirmasiBuang(() => router.canGoBack() ? router.back() : router.navigate("/"));
      return true;
    });
    return () => { lepas(); langganan.remove(); };
  }, [adaDraf, konfirmasiBuang]));

  async function muat(path = "", body?: object) {
    if (berjalan.current) return;
    berjalan.current = true;
    setSibuk(true);
    setPesan(null);
    setGagal(null);
    try {
      setBuku(await minta<BukuNilai>(`/api/m/nilai${path}`, { body }));
      if (path) {
        setPilihan(null);
        setKolom("T1");
        setCari(null);
      }
      setDraf({});
      if (body) setPesan({ jenis: "ok", teks: "Nilai tersimpan." });
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Buku nilai tidak dapat dibuka.";
      if (body) setGagal(e instanceof GalatJaringan ? "Koneksi ke server terputus." : teks);
      else setPesan({ jenis: "galat", teks });
    } finally {
      berjalan.current = false;
      setSibuk(false);
    }
  }

  useEffect(() => {
    let aktif = true;
    void minta<BukuNilai>("/api/m/nilai").then(
      data => { if (aktif) setBuku(data); },
      (e: unknown) => {
        if (aktif) setPesan({ jenis: "galat", teks: e instanceof Error ? e.message : "Buku nilai tidak dapat dibuka." });
      },
    ).finally(() => { if (aktif) setSibuk(false); });
    return () => { aktif = false; };
  }, []);

  function simpan() {
    if (!buku?.aktif || !adaDraf || tidakValid || sibuk) return;
    Keyboard.dismiss();
    void muat("", {
      kelas: buku.aktif.kelasId, mapel: buku.aktif.mapelId, semester: buku.semester,
      perubahan: perubahan.map(({ teks, ...sel }) => ({ ...sel, nilai: nilaiDariTeks(teks) })),
    });
  }

  function bukaKonteks() {
    if (!buku?.aktif || sibuk) return;
    const { kelasId, mapelId } = buku.aktif;
    const buka = () => { Keyboard.dismiss(); setPilihan({ kelasId, mapelId, semester: buku.semester }); };
    if (adaDraf) konfirmasiBuang(buka);
    else buka();
  }

  const kelasPilihan = [...new Map(buku?.pilihan.map(p => [p.kelasId, p.kelas])).entries()];
  const mapelPilihan = buku?.pilihan.filter(p => p.kelasId === pilihan?.kelasId) ?? [];
  const konteks = buku?.aktif ? `${buku.aktif.kelas} · ${singkatMapel(buku.aktif.mapel)}` : "";
  const semester = labelSemester(buku?.semesterPilihan.find(s => s.mulai === buku.semester)?.label ?? "");
  const kata = cari?.trim().toLocaleLowerCase("id-ID") ?? "";
  const siswa = buku?.siswa.filter(s => `${s.nama} ${s.nis ?? ""}`.toLocaleLowerCase("id-ID").includes(kata)) ?? [];

  const daftarId = siswa.map(x => x.id);

  function tabNilai(k: Kolom | "Rekap") {
    return <Pressable key={k} accessibilityRole="tab" accessibilityLabel={k} accessibilityState={{ selected: kolom === k }}
      onPress={() => { Keyboard.dismiss(); setKolom(k); }} style={[s.tab, kolom === k && s.tabAktif]}>
      <T tebal={kolom === k} ukuran={13} style={{ color: kolom === k ? W.utamaTua : W.redup }}>{k}</T>
    </Pressable>;
  }

  function chip(label: string, aktif: boolean, onPress: () => void) {
    return <Pressable key={label} accessibilityRole="radio" accessibilityState={{ checked: aktif, disabled: sibuk }}
      disabled={sibuk} onPress={onPress} style={[s.chip, aktif && s.chipAktif]}>
      {aktif && <Ionicons name="checkmark" color={W.putih} size={15} />}
      <T ukuran={13} tebal={aktif} style={{ color: aktif ? W.putih : W.teks }}>{label}</T>
    </Pressable>;
  }

  function panel(tampil: boolean, tutup: () => void, isi: ReactNode) {
    return <Modal visible={tampil} transparent animationType="slide" statusBarTranslucent onRequestClose={tutup}>
      <View style={s.lapisan}>
        <View accessibilityViewIsModal style={[s.panel, { paddingBottom: bottom + 12 }]}>
          <View style={s.gagang} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.isiPanel}>{isi}</ScrollView>
        </View>
      </View>
    </Modal>;
  }

  return <KeyboardAvoidingView style={s.layar} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <StatusBar style="dark" />
    <View style={[s.kepala, { paddingTop: top + 4 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Kembali" style={s.ikon} onPress={() => adaDraf ? konfirmasiBuang(kembali) : kembali()}>
        <Ionicons name="arrow-back" size={22} color={W.teks} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <T accessibilityRole="header" berat={800} ukuran={20}>Buku Nilai</T>
      </View>
      {!!buku?.aktif && <Pressable accessibilityRole="button" accessibilityLabel={cari === null ? "Cari siswa" : "Tutup pencarian"} style={s.ikon}
          onPress={() => { if (cari !== null) Keyboard.dismiss(); setCari(cari === null ? "" : null); }}>
          <Ionicons name={cari === null ? "search-outline" : "close"} size={21} color={W.teks} />
        </Pressable>}
    </View>
    {!!buku?.aktif && <>
      <Pressable accessibilityRole="button" accessibilityLabel="Ganti konteks" onPress={bukaKonteks} style={s.konteks}>
        <T style={{ flex: 1 }} tebal ukuran={13}>{konteks} · {semester}</T><Ionicons name="chevron-down" size={17} color={W.redup} />
      </Pressable>
      {cari !== null && <TextInput autoFocus accessibilityLabel="Nama atau NIS siswa" placeholder="Cari nama atau NIS siswa…" placeholderTextColor={W.redup}
        value={cari} onChangeText={setCari} style={s.cari} />}
      <View accessibilityRole="tablist" style={s.tabBar}>
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          {KOLOM.map(tabNilai)}
        </ScrollView>
        {tabNilai("Rekap")}
      </View>
    </>}
    <Layar>
      {pesan && !pilihan && <Pesan {...pesan} />}
      {!buku && (sibuk ? <Memuat /> : <Tombol judul="Coba lagi" onPress={() => void muat()} />)}
      {buku && !buku.aktif && <T>Belum ada kelas dan mata pelajaran pada jadwal Anda.</T>}
      {!!buku?.aktif && <>
        {!siswa.length && <T redup>{kata ? "Tidak ada siswa yang cocok." : "Belum ada siswa di kelas ini."}</T>}
        {kolom === "Rekap" && adaDraf && <Pesan jenis="antre" teks="Rekap menampilkan hasil terakhir tersimpan. Simpan perubahan untuk memperbarui rapor." />}
        <View>{siswa.map((siswa, i) => {
          const { id, nama, nis, hasil } = siswa;
          const teks = kolom === "Rekap" ? "" : draf[id]?.[kolom] ?? String(siswa.nilai[kolom] ?? "");
          const berikut = daftarId[i + 1];
          const salah = kolom !== "Rekap" && !dapatDisimpan(teks);
          return <View key={id} style={[s.baris, fokus === id && kolom !== "Rekap" && s.barisFokus]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T berat={700}>{nama}</T>
              <T redup ukuran={12}>NIS {nis ?? "—"}{kolom === "Rekap" && siswa.persen !== null ? ` · Kehadiran ${siswa.persen}%` : ""}</T>
            </View>
            {kolom === "Rekap" ? <View style={s.rekap}>
              {([["Harian", hasil.harian], ["Akhir", hasil.akhir], ["Rapor", hasil.rapor]] as const).map(([label, nilai]) =>
                <View key={label} accessible accessibilityLabel={`${label} ${formatNilai(nilai)}`} style={{ alignItems: "center" }}>
                  <T redup ukuran={12}>{label}</T><T berat={800} style={{ color: label === "Rapor" ? W.utamaTua : W.teks }}>{formatNilai(nilai)}</T>
                </View>)}
            </View> : <View style={s.sel}>
              <TextInput accessibilityLabel={`${kolom} · ${nama}`} keyboardType="decimal-pad" maxLength={6} selectTextOnFocus
                ref={el => { if (el) masukan.current.set(id, el); else masukan.current.delete(id); }}
                returnKeyType={berikut ? "next" : "done"} submitBehavior={berikut ? "submit" : "blurAndSubmit"}
                onSubmitEditing={() => { if (berikut) masukan.current.get(berikut)?.focus(); }}
                editable={!sibuk} value={teks} placeholder="—" placeholderTextColor={W.redup} onFocus={() => setFokus(id)} onBlur={() => setFokus("")}
                onChangeText={nilai => {
                  setDraf(lama => {
                    const baris = { ...lama[id] };
                    if (nilai === String(siswa.nilai[kolom] ?? "")) delete baris[kolom]; else baris[kolom] = nilai;
                    return { ...lama, [id]: baris };
                  });
                  setPesan(null);
                }}
                style={[s.masukan, fokus === id && s.masukanFokus, salah && { borderColor: W.merah }]} />
              {salah && <T ukuran={11} style={{ color: W.merah, textAlign: "right" }}>Nilai 0–100, maks. 2 desimal</T>}
            </View>}
          </View>;
        })}</View>
      </>}
    </Layar>
    {adaDraf && <View style={[s.simpan, tidakValid > 0 && { backgroundColor: W.merahMuda }]}>
      <Ionicons name={tidakValid ? "alert-circle-outline" : "warning-outline"} size={18} color={tidakValid ? W.merah : W.kuning} />
      <T tebal ukuran={13} style={{ flex: 1, color: tidakValid ? W.merah : W.kuning }}>
        {tidakValid ? `Perbaiki ${tidakValid} nilai tidak valid` : `${perubahan.length} perubahan belum disimpan`}
      </T>
      <Tombol judul="Simpan" onPress={simpan} memuat={sibuk} nonaktif={!!tidakValid} />
    </View>}
    {panel(!!pilihan, () => { if (!sibuk) setPilihan(null); }, pilihan && <>
      <View style={s.judulPanel}>
        <T accessibilityRole="header" berat={800} ukuran={18} style={{ flex: 1 }}>Pilih Kelas, Mapel &amp; Semester</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup konteks" disabled={sibuk} onPress={() => setPilihan(null)} style={s.ikon}><Ionicons name="close" size={21} color={W.teks} /></Pressable>
      </View>
      <T tebal>Kelas</T>
      <View style={s.chips}>{kelasPilihan.map(([id, nama]) => chip(nama, id === pilihan.kelasId, () => {
        if (id !== pilihan.kelasId) setPilihan({ ...pilihan, kelasId: id, mapelId: buku?.pilihan.find(p => p.kelasId === id)?.mapelId ?? "" });
      }))}</View>
      <T tebal>Mata Pelajaran</T>
      <View style={s.chips}>{mapelPilihan.map(p => chip(p.mapel, p.mapelId === pilihan.mapelId, () => setPilihan({ ...pilihan, mapelId: p.mapelId })))}</View>
      <T tebal>Semester</T>
      <View style={s.chips}>{buku?.semesterPilihan.map(p => chip(labelSemester(p.label), p.mulai === pilihan.semester, () => setPilihan({ ...pilihan, semester: p.mulai })))}</View>
      {pesan?.jenis === "galat" && <Pesan {...pesan} />}
      <Tombol judul="Terapkan" memuat={sibuk} nonaktif={!pilihan.mapelId} onPress={() => {
        const q = new URLSearchParams({ kelas: pilihan.kelasId, mapel: pilihan.mapelId, semester: pilihan.semester });
        void muat(`?${q}`);
      }} />
    </>)}
    {panel(!!gagal, () => setGagal(null), <>
      <T accessibilityRole="header" berat={800} ukuran={18}>Gagal Menyimpan Nilai</T>
      <T>{gagal} Perubahan di {konteks} masih ada di layar ini.</T>
      <Tombol judul="Coba Lagi" onPress={simpan} />
      <Tombol jenis="garis" judul="Tetap di Halaman" onPress={() => setGagal(null)} />
    </>)}
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  layar: { flex: 1, backgroundColor: W.latar },
  kepala: { flexDirection: "row", gap: 2, alignItems: "center", paddingHorizontal: 8, paddingBottom: 6 },
  ikon: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  konteks: { minHeight: 44, marginHorizontal: 16, marginBottom: 6, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 8, borderWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
  cari: { marginHorizontal: 16, minHeight: 44, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: W.garis, color: W.teks, ...huruf(500) },
  tabBar: { flexDirection: "row", borderBottomWidth: 1, borderColor: W.garis, paddingHorizontal: 12 },
  tab: { minHeight: 44, minWidth: 44, paddingHorizontal: 9, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderColor: "transparent" },
  tabAktif: { borderColor: W.utama },
  baris: { minHeight: 66, paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderColor: W.garis, flexDirection: "row", alignItems: "center", gap: 8 },
  barisFokus: { backgroundColor: W.utamaLatar },
  sel: { alignItems: "flex-end", gap: 4, maxWidth: 107 },
  masukan: { minWidth: 68, minHeight: 44, paddingHorizontal: 10, borderRadius: 7, borderWidth: 1, borderColor: W.garis, textAlign: "right", color: W.teks, backgroundColor: W.putih, ...huruf(700) },
  masukanFokus: { borderColor: W.utama },
  rekap: { flexDirection: "row", gap: 10 },
  simpan: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: W.kuningMuda, borderTopWidth: 1, borderColor: W.garis },
  lapisan: { flex: 1, justifyContent: "flex-end", backgroundColor: "#0006" },
  panel: { maxHeight: "85%", borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: W.putih },
  gagang: { width: 38, height: 4, alignSelf: "center", marginTop: 8, borderRadius: 2, backgroundColor: W.garis },
  isiPanel: { padding: 16, gap: 12 },
  judulPanel: { flexDirection: "row", alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { minHeight: 44, paddingHorizontal: 10, borderRadius: 22, borderWidth: 1, borderColor: W.garis, flexDirection: "row", alignItems: "center", gap: 4 },
  chipAktif: { backgroundColor: W.utama, borderColor: W.utama },
});
