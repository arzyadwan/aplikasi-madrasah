import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { Cap, Daftar, GeserTanggal, Habis, JudulBagian, Kaki, Kepala, LayarBuku, Lis, Ruang, TANDA } from "@/components/buku";
import { useTanggalTab } from "@/components/ganti-tanggal";
import { BarisKartu, Kartu, RekapKartu, RUPA } from "@/components/kartu";
import { Masukan, Pesan, T, Tombol, W } from "@/components/ui";
import { getar, Kerangka } from "@/components/v2";
import { minta } from "@/lib/api";
import { kabarkan } from "@/lib/kabar";
import { konfirmasi } from "@/lib/konfirmasi";
import { aturBelumDiperiksa } from "@/lib/lencana";
import { useMuat, useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, teksRekap, type ItemJurnal } from "@/lib/tipe";
import { formatTanggal, rentangWaktu } from "@/lib/waktu";

const STATUS_ABSEN = ["S", "I", "A"] as const;
const namaGuru = (j: ItemJurnal) => j.guru.split(",")[0];
const pelajaran = (j: ItemJurnal) => `${j.kelas}, ${j.mapel}`;
const tanggalRingkas = (t: string) => formatTanggal(t).replace(/ \d{4}$/, "");
const perluDibaca = (j: ItemJurnal) => STATUS_ABSEN.some(k => !!j.rekap[k]) || !!j.catatan || !!j.menggantikan;
const pengganti = (j: ItemJurnal) => j.menggantikan?.split(",")[0];

export default function Jurnal() {
  const { pengguna } = useSaya();
  const { tanggal, setTanggal, hariIni, dituju, buka } = useTanggalTab();
  const tunggu = useMuat<{ jurnal: ItemJurnal[]; total: number }>("/api/m/jurnal?tunggu=1");
  const harian = useMuat<{ jurnal: ItemJurnal[] }>(`/api/m/jurnal?tanggal=${tanggal}`);
  const { muat: muatTunggu } = tunggu;
  const { muat: muatHarian } = harian;
  const muat = useCallback(() => { muatTunggu(); muatHarian(); }, [muatTunggu, muatHarian]);
  useSegarkan(muat);
  const kepala = pengguna.peran === "KEPALA";
  const [dibuka, setDibuka] = useState(dituju);
  useEffect(() => { setDibuka(dituju); }, [dituju, buka]);
  const [bukaSudah, setBukaSudah] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [tersimpan, setTersimpan] = useState<Record<string, string | null>>({});
  const kunci = useRef(false);

  const { data, galat, memuat } = bukaSudah ? harian : tunggu;
  const total = tunggu.data?.total;
  const belum = (tunggu.data?.jurnal ?? []).filter(j => !Object.hasOwn(tersimpan, j.id));
  const urut = belum.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || Number(perluDibaca(b)) - Number(perluDibaca(a)));
  const hadir = urut.filter(j => !perluDibaca(j));
  const jurnalHarian = (harian.data?.jurnal ?? []).map(j => Object.hasOwn(tersimpan, j.id)
    ? { ...j, diperiksa: true, catatanKepala: tersimpan[j.id] }
    : j);
  const tampil = bukaSudah ? jurnalHarian.filter(j => j.diperiksa) : urut;
  const kelompok = [...new Set(tampil.map(j => j.tanggal))];
  const rincian = urut.find(j => j.id === dibuka) ?? jurnalHarian.find(j => j.id === dibuka);
  const posisi = urut.findIndex(j => j.id === dibuka);

  useEffect(() => { if (total != null) aturBelumDiperiksa(total); }, [total]);
  useEffect(() => {
    if (!tunggu.memuat && tunggu.data) setTersimpan({});
  }, [tunggu.data, tunggu.memuat]);

  const kembali = useCallback(() => {
    if (kunci.current) return;
    if (dibuka) setDibuka(null);
    else setBukaSudah(false);
  }, [dibuka]);
  useFocusEffect(useCallback(() => {
    if (!dibuka && !bukaSudah) return;
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => {
      kembali();
      return true;
    });
    return () => langganan.remove();
  }, [dibuka, bukaSudah, kembali]));

  async function kirim(ids: string[], catatan: string | null = null) {
    await minta("/api/m/jurnal", { body: { ids, catatan, batal: false } });
    setTersimpan(lama => ({ ...lama, ...Object.fromEntries(ids.map(id => [id, catatan])) }));
    getar("sukses");
  }

  async function tandaiHadir() {
    if (!kepala || kunci.current) return;
    kunci.current = true;
    const ids = hadir.map(j => j.id);
    try {
      if (!await konfirmasi("Tandai diperiksa", `${ids.length} jurnal dari semua tanggal, yang semua siswanya hadir dan tanpa catatan, akan ditandai sudah diperiksa.`, "Tandai")) return;
      setSibuk(true);
      setPesan(null);
      for (let i = 0; i < ids.length; i += 200) await kirim(ids.slice(i, i + 200));
      kabarkan(`${ids.length} jurnal ditandai sudah diperiksa`);
      muat();
    } catch (e) {
      setPesan(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi.");
      muat();
    } finally { kunci.current = false; setSibuk(false); }
  }

  if (rincian) return <RincianJurnal key={rincian.id} j={rincian} bolehPeriksa={kepala && !rincian.diperiksa}
    posisi={`${posisi + 1 || 1} dari ${Math.max(1, urut.length)}`} onKembali={kembali}
    onPeriksa={async catatan => {
      if (kunci.current) return;
      kunci.current = true;
      try {
        await kirim([rincian.id], catatan);
        setDibuka(urut[posisi + 1]?.id ?? null);
        kabarkan(`Jurnal ${rincian.kelas} ditandai sudah diperiksa`);
        muat();
      } finally { kunci.current = false; }
    }} />;

  return <LayarBuku segarkan={muat} memuat={memuat} kepala={bukaSudah
    ? <Kepala judul="Sudah diperiksa" sub={formatTanggal(tanggal)} onKembali={kembali}
      kanan={<GeserTanggal tanggal={tanggal} maks={hariIni} onUbah={setTanggal} />} />
    : <Kepala akar judul="Periksa jurnal" sub={total == null ? undefined : `${Math.max(0, total - Object.keys(tersimpan).length)} belum diperiksa`} />}>
    {pesan && !bukaSudah && <Ruang><Pesan jenis="galat" teks={pesan} /></Ruang>}
    {memuat && !data && <Ruang><Kerangka baris={5} /></Ruang>}
    {galat && <Ruang><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></Ruang>}
    {!bukaSudah && kepala && hadir.length > 1 && <Pressable accessibilityRole="button" disabled={sibuk}
      accessibilityState={{ disabled: sibuk, busy: sibuk }} onPress={() => void tandaiHadir()} style={s.tandai}>
      <Ionicons name="checkmark-done" size={20} color={W.utamaTua} />
      <T berat={700} ukuran={15} style={s.teksTandai}>{sibuk ? "Menyimpan…" : `Tandai ${hadir.length} jurnal yang semua siswanya hadir`}</T>
    </Pressable>}
    {data && !tampil.length && (bukaSudah
      ? <Habis judul="Belum ada jurnal yang diperiksa pada tanggal ini" />
      : <Habis judul="Semua jurnal sudah diperiksa" ket="Jurnal baru dari guru akan muncul di sini." />)}
    {kelompok.map(t => <Fragment key={t}>
      {!bukaSudah && <JudulBagian>{t === hariIni ? "Hari ini" : tanggalRingkas(t)}</JudulBagian>}
      {tampil.filter(j => j.tanggal === t).map(j => {
        const [mulai, selesai] = rentangWaktu(j.waktu ?? "");
        return <BarisKartu key={j.id} rupa="isi" diperiksa={j.diperiksa} mulai={mulai ?? `Jam ${j.jamMulai}`} selesai={selesai} judul={j.kelas} mapel={j.mapel}
          ket={[namaGuru(j), j.menggantikan && `menggantikan ${pengganti(j)}`].filter(Boolean).join(", ")} onPress={() => setDibuka(j.id)}
          label={[j.kelas, j.mapel, namaGuru(j), teksRekap(j.rekap), j.catatan && "ada catatan", j.diperiksa && "sudah diperiksa"].filter(Boolean).join(", ")}>
          <RekapKartu r={j.rekap} />
          {!!j.catatan && <T berat={700} ukuran={14.5} numberOfLines={1} style={{ color: RUPA.isi.teks }}>Catatan: {j.catatan}</T>}
        </BarisKartu>;
      })}
    </Fragment>)}
    {!bukaSudah && total != null && total > (tunggu.data?.jurnal.length ?? 0) && <Ruang>
      <T redup ukuran={13} style={s.tengah}>Menampilkan {tunggu.data?.jurnal.length} jurnal terbaru dari {total}.</T>
    </Ruang>}
    {!bukaSudah && <Pressable accessibilityRole="button" style={s.tautan} onPress={() => setBukaSudah(true)}>
      <T berat={700} ukuran={15.5} style={{ color: W.utama }}>Lihat yang sudah diperiksa</T>
    </Pressable>}
  </LayarBuku>;
}

function RincianJurnal({ j, bolehPeriksa, posisi, onKembali, onPeriksa }: {
  j: ItemJurnal; bolehPeriksa: boolean; posisi: string; onKembali: () => void; onPeriksa: (catatan: string | null) => Promise<void>;
}) {
  const [catatan, setCatatan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const menyimpan = useRef(false);
  async function simpan() {
    if (!bolehPeriksa || menyimpan.current) return;
    menyimpan.current = true;
    setSibuk(true);
    setGalat(null);
    try {
      await onPeriksa(catatan.trim() || null);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi.");
    } finally { menyimpan.current = false; setSibuk(false); }
  }

  const bagian = [
    { label: "Materi", isi: j.materi },
    { label: "Kehadiran", isi: teksRekap(j.rekap) },
    { label: "KD atau tujuan pembelajaran", isi: j.kd },
    { label: "Catatan guru", isi: j.catatan },
  ];
  return <LayarBuku kepala={<Kepala judul={pelajaran(j)} onKembali={onKembali}
    sub={`${namaGuru(j)}, ${tanggalRingkas(j.tanggal).replace(",", "")}`} />}
    kaki={bolehPeriksa ? <Kaki judul={posisi} sub="belum diperiksa"
      tombol={{ judul: "Sudah diperiksa", memuat: sibuk, onPress: () => void simpan() }} /> : undefined}>
    <Ruang style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12 }}>
      <Kartu rupa="isi" diperiksa={j.diperiksa}>
        <T ukuran={14.5} style={{ color: RUPA.isi.redup }}>{j.waktu ? j.waktu.replace(/:/g, ".") : `Jam ke-${j.jamMulai}`}</T>
        <T berat={800} ukuran={20} style={{ color: RUPA.isi.teks, paddingVertical: 4 }}>{j.materi || "Materi belum diisi"}</T>
        <RekapKartu r={j.rekap} />
        {(!!j.menggantikan || j.diperiksa) && <T ukuran={14.5} style={{ color: RUPA.isi.redup, paddingTop: 6 }}>{[
          j.menggantikan && `Menggantikan ${pengganti(j)}${j.mapelSemula ? `, ${j.mapelSemula}` : ""}`,
          j.diperiksa && (j.diperiksaOleh ? `Sudah diperiksa oleh ${j.diperiksaOleh.split(",")[0]}` : TANDA.periksa.teks)].filter(Boolean).join(". ")}</T>}
      </Kartu>
      {bagian.slice(2).map(({ label, isi }) => isi && <View key={label} style={[s.bagian, { paddingHorizontal: 4 }]}>
        <T redup ukuran={14.5}>{label}</T>
        <T berat={600} ukuran={16.5}>{isi}</T>
      </View>)}
    </Ruang>
    {!!j.tidakHadir?.length && <Daftar>{j.tidakHadir.map((x, i) => <Lis key={i} judul={x.nama}
      tanda={[{ teks: x.keterangan || "Tanpa keterangan" }]}
      kanan={x.status !== "H" && <Cap status={x.status} teks={LABEL_STATUS_SISWA[x.status]} />} />)}</Daftar>}
    {!!j.catatanKepala && <Ruang><Pesan jenis="ok" teks={`Catatan kepala madrasah: ${j.catatanKepala}`} /></Ruang>}
    {bolehPeriksa && <Ruang style={s.form}>
      <Masukan label="Catatan untuk guru" placeholder="Boleh kosong" multiline value={catatan}
        onChangeText={setCatatan} style={s.masukan} editable={!sibuk} />
      <T redup ukuran={14.5}>Setelah ditandai, guru tidak bisa mengubah jurnal ini.</T>
      {galat && <Pesan jenis="galat" teks={galat} />}
    </Ruang>}
  </LayarBuku>;
}

const s = StyleSheet.create({
  tandai: { marginHorizontal: 14, marginTop: 6, paddingHorizontal: 14, paddingVertical: 8, minHeight: 48, borderRadius: 7, borderWidth: 2, borderColor: "#7F958A", backgroundColor: W.putih, flexDirection: "row", alignItems: "center", gap: 10 },
  teksTandai: { flex: 1, color: W.utamaTua },
  tautan: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 12 },
  tengah: { textAlign: "center" },
  rincian: { paddingHorizontal: 18, paddingVertical: 18, gap: 11 },
  bagian: { gap: 3 },
  form: { paddingTop: 18, gap: 14 },
  masukan: { minHeight: 90, textAlignVertical: "top" },
});
