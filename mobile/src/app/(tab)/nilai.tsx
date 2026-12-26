import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Keyboard, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Daftar, GarisGanda, Habis, Kaki, Kepala, LayarBuku, Lembar, Opsi, Pemilih, Pilih, Ruang } from "@/components/buku";
import { huruf, Masukan, Memuat, Pesan, T, Tombol, W } from "@/components/ui";
import { GalatJaringan, minta } from "@/lib/api";
import { kabarkan } from "@/lib/kabar";
import { usePapanKetik } from "@/lib/papan-ketik";
import { useSaya } from "@/lib/sesi";
import { pasangPenjaga } from "@/lib/penjaga";
import { KOLOM, TUGAS, ULANGAN, formatNilai, hitungNilai, nilaiDariTeks, type BukuNilai, type Kolom } from "@/lib/nilai";

type Konteks = { kelasId: string; mapelId: string; semester: string };

function labelSemester(label: string) {
  return label.replace(/^Semester 1\s*[·,–-]?\s*/, "Semester ganjil ").replace(/^Semester 2\s*[·,–-]?\s*/, "Semester genap ");
}

function dapatDisimpan(teks: string) {
  try {
    nilaiDariTeks(teks);
    return true;
  } catch {
    return false;
  }
}

/** Isi kotak nilai memakai koma, seperti yang diketik guru. */
const teksNilai = (n?: number | null) => n == null ? "" : String(n).replace(".", ",");
const namaKolom = (k: Kolom) => k === "NU" ? "Ulangan umum" : k.startsWith("UH") ? `Ulangan ${k.slice(2)}` : `Tugas ${k.slice(1)}`;
const kelompok = [
  { judul: "Tugas", kolom: TUGAS },
  { judul: "Ulangan harian", kolom: ULANGAN },
  { judul: "Akhir semester", kolom: ["NU"] as const },
];
const lebarRapor = [46, 54, 46, 46];
type Siswa = BukuNilai["siswa"][number];
type ReferensiNilai = { focus: () => void };
type MasukanNilai = Map<string, ReferensiNilai>;

const BarisNilai = memo(function BarisNilai({ siswa, nomor, kolom, teks, berikut, bacaSaja, masukan, ubah }: {
  siswa: Siswa; nomor: number; kolom: Kolom | null; teks: string; berikut?: string;
  bacaSaja: boolean; masukan: MasukanNilai;
  ubah: (id: string, kolom: Kolom, asli: string, teks: string) => void;
}) {
  const [fokus, setFokus] = useState(false);
  const { id, nama } = siswa;
  const pasang = useCallback((el: ReferensiNilai | null) => {
    if (el) masukan.set(id, el);
    else masukan.delete(id);
  }, [id, masukan]);
  const salah = !dapatDisimpan(teks);
  const hasil = kolom ? null : hitungNilai(siswa.nilai);
  return <View style={[s.baris, !!kolom && s.ubinSiswa, !!kolom && !!teks.trim() && !salah && { backgroundColor: "#C9E6D7" }, !!kolom && salah && { backgroundColor: "#FDEAEA" }]}>
    <View style={[s.tengah, { width: kolom ? 34 : 30 }]}><T redup ukuran={14}>{nomor}</T></View>
    <View style={[s.nama, !!kolom && { borderLeftWidth: 0 }]}><T berat={600} ukuran={kolom ? 15.5 : 14.5}>{nama}</T></View>
    {kolom ? <View style={[s.tengah, { width: 88 }]}>
      <TextInput ref={pasang} accessibilityLabel={`${namaKolom(kolom)}, ${nama}${salah ? ", perlu dibetulkan" : ""}`}
        inputMode="decimal" maxLength={6} selectTextOnFocus editable={!bacaSaja} value={teks}
        returnKeyType={berikut ? "next" : "done"} submitBehavior={berikut ? "submit" : "blurAndSubmit"}
        onSubmitEditing={() => { if (berikut) masukan.get(berikut)?.focus(); }}
        onFocus={() => setFokus(true)} onBlur={() => setFokus(false)}
        onChangeText={nilai => ubah(id, kolom, teksNilai(siswa.nilai[kolom]), nilai)}
        style={[s.masukan, huruf(700), fokus && s.fokus, salah && s.salah]} />
    </View> : hasil && [hasil.tugas, hasil.uh, hasil.harian, hasil.rapor].map((nilai, i) =>
      <View key={i} style={[s.sel, s.tengah, { width: lebarRapor[i] }, i === 3 && s.rapor]}>
        <T ukuran={14.5} style={i === 3 && { color: W.utamaTua }} berat={i === 3 ? 800 : 400}>{formatNilai(nilai)}</T>
      </View>)}
  </View>;
});

export default function LayarNilai() {
  const { pengguna } = useSaya();
  const bacaSaja = pengguna.peran === "ADMIN" || (pengguna.peran !== "GURU" && !pengguna.mengajar);
  const [buku, setBuku] = useState<BukuNilai | null>(null);
  const [kolom, setKolom] = useState<Kolom>("T1");
  const [pilihKelas, setPilihKelas] = useState(false);
  const [draf, setDraf] = useState<Record<string, Partial<Record<Kolom, string>>>>({});
  const [sibuk, setSibuk] = useState(true);
  const [pesan, setPesan] = useState<{ teks: string; jenis: "ok" | "galat" } | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const [cari, setCari] = useState<string | null>(null);
  const [mode, setMode] = useState<"isi" | "rapor">(bacaSaja ? "rapor" : "isi");
  const [pilihKolom, setPilihKolom] = useState(false);
  const mengetik = usePapanKetik();
  const berjalan = useRef(false);
  const masukan = useRef<MasukanNilai>(new Map());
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
        setPilihKelas(false);
        setKolom("T1");
        setMode(bacaSaja ? "rapor" : "isi");
        setCari(null);
      }
      setDraf({});
      if (body && buku?.aktif) kabarkan(`${namaKolom(kolom)} kelas ${buku.aktif.kelas} tersimpan`);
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
    if (bacaSaja || !buku?.aktif || !adaDraf || tidakValid || sibuk || berjalan.current) return;
    Keyboard.dismiss();
    void muat("", {
      kelas: buku.aktif.kelasId, mapel: buku.aktif.mapelId, semester: buku.semester,
      perubahan: perubahan.map(({ teks, ...sel }) => ({ ...sel, nilai: nilaiDariTeks(teks) })),
    });
  }

  function pindah(lanjut: () => void) {
    if (sibuk || berjalan.current) return;
    Keyboard.dismiss();
    if (adaDraf) konfirmasiBuang(lanjut);
    else lanjut();
  }

  const aktif = buku?.aktif;
  const bukaBuku = (k: Konteks) => k.kelasId === aktif?.kelasId && k.mapelId === aktif.mapelId && k.semester === buku?.semester ? setPilihKelas(false) : pindah(() => void muat(`?${new URLSearchParams({ kelas: k.kelasId, mapel: k.mapelId, semester: k.semester })}`));

  const ubahNilai = useCallback((id: string, k: Kolom, asli: string, teks: string) => {
    setDraf(lama => {
      const baris = { ...lama[id] };
      if (teks === asli) delete baris[k];
      else baris[k] = teks;
      return { ...lama, [id]: baris };
    });
    setPesan(null);
  }, []);

  const semua = buku?.siswa ?? [];
  const kata = cari?.trim().toLocaleLowerCase("id-ID") ?? "";
  const siswa = semua.map((data, i) => ({ data, nomor: i + 1 }))
    .filter(({ data }) => `${data.nama} ${data.nis ?? ""}`.toLocaleLowerCase("id-ID").includes(kata));
  const konteks = aktif ? `${aktif.kelas}, ${aktif.mapel}` : "";
  const semester = labelSemester(buku?.semesterPilihan.find(p => p.mulai === buku.semester)?.label ?? "");
  const laporan = mode === "rapor";
  const nama = namaKolom(kolom);
  const terisi = semua.filter(x => (draf[x.id]?.[kolom] ?? teksNilai(x.nilai[kolom])).trim()).length;
  const header = laporan ? ["No", "Nama", "Tugas", "Ulangan", "Harian", "Rapor"] : ["No", "Nama siswa", nama];
  const hasilKosong = !semua.some(x => x.nilai.NU != null);

  return <>
    <LayarBuku kepala={<>
      <Kepala judul="Nilai" sub={mengetik && konteks ? konteks : semester} akar={pengguna.peran === "GURU"} onKembali={() => pindah(kembali)}
        kanan={aktif && <Pressable accessibilityRole="button" accessibilityLabel={cari === null ? "Cari siswa" : "Tutup pencarian"}
          style={s.ikon} onPress={() => {
            if (cari !== null) Keyboard.dismiss();
            setCari(cari === null ? "" : null);
          }}><Ionicons name={cari === null ? "search-outline" : "close"} size={22} color={W.utamaTua} /></Pressable>} />
      {/* Saat mengetik, pilihan disembunyikan supaya lebih banyak siswa terlihat di atas papan ketik */}
      {aktif && buku && (!mengetik || cari !== null) && <Ruang style={s.alat}>
        {!mengetik && <Pemilih label="Kelas" nilai={konteks} onPress={() => {
          if (sibuk) return;
          Keyboard.dismiss();
          setPilihKelas(true);
        }} />}
        {cari !== null && <Masukan label="Cari nama atau NIS siswa" sembunyikanLabel autoFocus
          placeholder="Cari nama atau NIS siswa" value={cari} onChangeText={setCari} />}
        {!mengetik && <Pilih pilihan={[{ kunci: "isi", label: "Isi nilai" }, { kunci: "rapor", label: "Rapor" }]}
          nilai={mode} onUbah={k => pindah(() => setMode(k))} />}
        {!mengetik && (laporan ? hasilKosong && <T redup ukuran={14.5}>Nilai rapor muncul setelah ulangan umum diisi.</T>
          : <Pemilih label="Yang diisi" nilai={nama} onPress={() => {
            if (sibuk) return;
            Keyboard.dismiss();
            setPilihKolom(true);
          }} />)}
      </Ruang>}
      {siswa.length > 0 && <><View style={[s.baris, s.kop, !laporan && { paddingHorizontal: 12 }]}>
        {header.map((label, i) => <View key={label} style={i === 1 ? [s.nama, !laporan && { borderLeftWidth: 0 }] : [
          s.tengah, laporan && i > 1 && s.sel, { width: i === 0 ? (laporan ? 30 : 34) : laporan ? lebarRapor[i - 2] : 88 },
        ]}><T redup tebal ukuran={laporan ? 12 : 12.5}>{label}</T></View>)}
      </View>{laporan && <GarisGanda />}</>}
    </>} kaki={aktif && !laporan && <Kaki galat={tidakValid > 0}
      judul={tidakValid ? `${tidakValid} nilai perlu dibetulkan` : `${terisi} dari ${semua.length} terisi`}
      sub={tidakValid ? "Isi angka 0 sampai 100" : bacaSaja ? "Hanya bisa melihat" : adaDraf ? "Belum disimpan" : "Sudah tersimpan"}
      tombol={bacaSaja ? undefined : { judul: "Simpan", onPress: simpan, nonaktif: !adaDraf || !!tidakValid, memuat: sibuk }} />}>
      {pesan && !pilihKelas && <Ruang><Pesan {...pesan} /></Ruang>}
      {!buku && <Ruang>{sibuk ? <Memuat /> : <Tombol judul="Coba lagi" onPress={() => void muat()} />}</Ruang>}
      {buku && !aktif && <Habis ikon="calendar-outline" judul="Belum ada kelas dan mata pelajaran di jadwal Anda" />}
      {aktif && (siswa.length ? <Daftar>
        {siswa.map(({ data, nomor }, i) => <BarisNilai key={data.id} siswa={data} nomor={nomor}
          kolom={laporan ? null : kolom} teks={laporan ? "" : draf[data.id]?.[kolom] ?? teksNilai(data.nilai[kolom])}
          berikut={siswa[i + 1]?.data.id} bacaSaja={sibuk || bacaSaja} masukan={masukan.current} ubah={ubahNilai} />)}
        {laporan && <GarisGanda />}
      </Daftar> : <Habis ikon={kata ? "search-outline" : "people-outline"} judul={kata ? "Tidak ada siswa yang cocok" : "Belum ada siswa di kelas ini"} />)}
    </LayarBuku>
    <Lembar buka={pilihKelas} judul="Pilih kelas" onTutup={() => { if (!sibuk) setPilihKelas(false); }}>
      {aktif && buku && <>
        {buku.pilihan.map(p => <Opsi key={`${p.kelasId}:${p.mapelId}`} teks={`${p.kelas}, ${p.mapel}`} sibuk={sibuk}
          dipilih={p.kelasId === aktif.kelasId && p.mapelId === aktif.mapelId}
          onPress={() => bukaBuku({ kelasId: p.kelasId, mapelId: p.mapelId, semester: buku.semester })} />)}
        <T accessibilityRole="header" berat={800} ukuran={19} style={{ paddingTop: 14 }}>Semester</T>
        {buku.semesterPilihan.map(p => <Opsi key={p.mulai} teks={labelSemester(p.label).replace(/^Semester g/, "G")} sibuk={sibuk}
          dipilih={p.mulai === buku.semester}
          onPress={() => bukaBuku({ kelasId: aktif.kelasId, mapelId: aktif.mapelId, semester: p.mulai })} />)}
        {pesan?.jenis === "galat" && <Pesan {...pesan} />}
        {sibuk && <Memuat />}
      </>}
    </Lembar>
    <Lembar buka={pilihKolom} judul="Nilai apa yang diisi?" onTutup={() => setPilihKolom(false)}>
      {kelompok.map(grup => <View key={grup.judul} style={s.kelompok}>
        <T tebal>{grup.judul}</T>
        <View style={s.kisi}>{grup.kolom.map(k => {
          const n = semua.filter(x => (draf[x.id]?.[k] ?? teksNilai(x.nilai[k])).trim()).length;
          const dipilih = k === kolom;
          return <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: dipilih }}
            style={[s.ubin, { width: k === "NU" ? "100%" : "33.333%" }]} onPress={() => {
              setPilihKolom(false);
              if (!dipilih) pindah(() => setKolom(k));
            }}>
            <View style={[s.petak, dipilih && s.petakAktif]}>
              <T tebal ukuran={16} style={dipilih && { color: W.putih }}>{namaKolom(k)}</T>
              <T redup ukuran={13.5} style={dipilih && { color: W.putih }}>{!n ? "Kosong" : n === semua.length ? "Lengkap" : `${n} terisi`}</T>
            </View>
          </Pressable>;
        })}</View>
      </View>)}
    </Lembar>
    <Lembar buka={!!gagal} judul="Gagal menyimpan nilai" onTutup={() => setGagal(null)}>
      <T>{gagal} Perubahan di {konteks} masih ada di layar ini.</T>
      <Tombol judul="Coba lagi" onPress={simpan} />
      <Tombol jenis="garis" judul="Tetap di halaman" onPress={() => setGagal(null)} />
    </Lembar>
  </>;
}

const s = StyleSheet.create({
  ikon: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  alat: { paddingHorizontal: 14, paddingVertical: 12, gap: 9, borderBottomWidth: 1, borderColor: W.garis },
  baris: { flexDirection: "row", minHeight: 54, borderBottomWidth: 1, borderColor: W.garis },
  ubinSiswa: { marginHorizontal: 12, marginBottom: 3, borderRadius: 5, borderBottomWidth: 0, backgroundColor: "#EEF2F0", minHeight: 52 },
  kop: { minHeight: 32, borderBottomWidth: 0 },
  sel: { borderLeftWidth: 1, borderColor: "#E6EBE9" },
  tengah: { alignItems: "center", justifyContent: "center" },
  nama: { flex: 1, minWidth: 0, justifyContent: "center", paddingVertical: 5, paddingLeft: 8, paddingRight: 6, borderLeftWidth: 1, borderColor: "#E6EBE9" },
  masukan: { width: 76, height: 44, paddingVertical: 0, borderWidth: 1.5, borderColor: W.tepi, borderRadius: 7, textAlign: "center", backgroundColor: W.putih, color: W.teks, fontSize: 17 },
  fokus: { borderWidth: 2.5, borderColor: W.utama },
  salah: { borderColor: W.merah, backgroundColor: "#FDEAEA", color: W.merah },
  rapor: { backgroundColor: "#F1F7F4" },
  kelompok: { gap: 6 },
  kisi: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
  ubin: { paddingHorizontal: 4, paddingBottom: 8 },
  petak: { minHeight: 58, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: W.tepi, borderRadius: 7 },
  petakAktif: { backgroundColor: W.utamaTua, borderColor: W.utamaTua },
});
