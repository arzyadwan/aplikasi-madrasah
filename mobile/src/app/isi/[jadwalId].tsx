import { useNetInfo } from "@react-native-community/netinfo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  TextInput,
} from "react-native";
import { GalatJaringan, GalatServer, minta } from "@/lib/api";
import { idBaru, isiAntrean, kirimAtauAntre, useAntrean, type ItemAntrean } from "@/lib/antrean";
import { cacheHariIni } from "@/lib/hari-ini";
import { konfirmasi } from "@/lib/konfirmasi";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { bacaJson, hapus, simpanJson } from "@/lib/penyimpanan";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type ItemJadwal, type ResponsHariIni, type StatusSiswa } from "@/lib/tipe";
import { singkatMapel, tanpaGelar } from "@/lib/nama";
import { jamBuka, jamDiZona, jamTitik, tanggalDiZona } from "@/lib/waktu";
import { getar, Kerangka } from "@/components/v2";
import { huruf, Masukan, Pesan, T, Tombol, W, type JenisPesan } from "@/components/ui";
import { GarisGanda, Pemilih, Opsi, Lembar, Cap, JudulBagian, Kaki, Kepala, Ruang, Tanda, kembali } from "@/components/buku";
import { teksHadir } from "@/components/beranda-guru";
import { kabarkan } from "@/lib/kabar";

const URUTAN: StatusSiswa[] = ["H", "S", "I", "A"];

function akhiriKalimat(teks: string) {
  const kalimat = teks.trimEnd();
  return /[.!?]$/.test(kalimat) ? kalimat : `${kalimat}.`;
}

type Draf = {
  /** Hanya bila menggantikan guru lain */
  mapelId?: string | null;
  materi: string;
  kd: string;
  catatan: string;
  isian: Record<string, { status: StatusSiswa; keterangan: string }>;
};

type MateriLalu = { materi: string; tanggal?: string };

export default function IsiPertemuan() {
  const { jadwalId, antreanId } = useLocalSearchParams<{ jadwalId: string; antreanId?: string }>();
  const { pengguna, zona } = useSaya();
  const hari = tanggalDiZona(zona);
  const prefix = `draf_v1/${encodeURIComponent(pengguna.id)}/`;
  const kunci = `${prefix}${hari}/${jadwalId}`;
  const [muatan, setMuatan] = useState<{
    kunci: string;
    item?: ItemJadwal;
    materiLalu?: MateriLalu;
    tanggal: string;
    offline: boolean;
    galat?: string;
    draf?: Draf | null;
    lokal?: ItemAntrean;
  }>();

  useEffect(() => {
    let aktif = true;

    async function buka() {
      const lama = (await AsyncStorage.getAllKeys()).filter(
        k => k.startsWith(prefix) && !k.startsWith(`${prefix + hari}/`),
      );
      if (lama.length) await hapus(...lama);

      const lokal = [...isiAntrean()].reverse().find(
        x =>
          (!antreanId || x.id === antreanId) &&
          x.path === "/api/pertemuan" &&
          x.body.jadwalId === jadwalId &&
          x.body.tanggal === hari,
      );
      const draf = await bacaJson<Draf>(kunci);
      const cache = await cacheHariIni();
      let r = cache;
      let offline = false;
      let galat: string | undefined;

      if (
        !lokal?.jadwal &&
        (!lokal || !cache?.data.jadwal.some(j => j.id === jadwalId) || cache.data.tanggal !== hari)
      ) {
        try {
          r = await minta<ResponsHariIni>(`/api/m/hari-ini?jadwal=${encodeURIComponent(jadwalId)}`);
          if (r.data.jadwal.some(j => j.id === jadwalId && j.milikSaya)) {
            await simpanJson("cache_hari_ini", r);
          }
        } catch (e) {
          if (e instanceof GalatServer && e.status < 500) r = null;
          offline = e instanceof GalatJaringan;
          galat = e instanceof Error ? e.message : "Gagal memuat jadwal.";
        }
      }

      const item = lokal?.jadwal ?? r?.data.jadwal.find(j => j.id === jadwalId);
      const tanggal = lokal?.jadwal ? hari : r?.data.tanggal ?? "";
      let materiLalu: MateriLalu | undefined;

      if (item && r?.data.tanggal === tanggal) {
        const sebelumnya = r.data.jadwal
          .filter(
            j =>
              j.kelas.id === item.kelas.id &&
              j.mapel.id === item.mapel.id &&
              j.jamSelesai < item.jamMulai &&
              j.pertemuan?.materi.trim(),
          )
          .sort((a, b) => b.jamSelesai - a.jamSelesai)[0];

        if (sebelumnya?.pertemuan?.materi.trim()) {
          materiLalu = { materi: sebelumnya.pertemuan.materi, tanggal };
        } else if (item.materiLalu?.materi.trim()) {
          materiLalu = { materi: item.materiLalu.materi, tanggal: item.materiLalu.tanggal };
        }
      }

      if (aktif) setMuatan({ kunci, item, tanggal, materiLalu, offline, galat, draf, lokal });
    }

    buka().catch(() => {
      if (aktif) {
        setMuatan({
          kunci,
          tanggal: "",
          offline: false,
          galat: "Penyimpanan HP tidak dapat dibaca.",
        });
      }
    });

    return () => {
      aktif = false;
    };
  }, [antreanId, hari, jadwalId, kunci, prefix]);

  if (muatan?.kunci !== kunci) {
    return (
      <View style={{ flex: 1, backgroundColor: W.latar }}>
        <LayarMemuat />
      </View>
    );
  }

  if (!muatan.item) {
    return (
      <View style={{ flex: 1, backgroundColor: W.latar }}>
        <Kepala judul="Absen dan jurnal" />
        <ScrollView>
          <Ruang>
          <Pesan
            jenis="galat"
            teks={
              muatan.offline
                ? "Jadwal ini belum tersimpan di HP. Sambungkan internet lalu coba lagi."
                : muatan.galat ?? "Jadwal tidak ditemukan untuk hari ini."
            }
          />
          <Tombol jenis="garis" judul="Kembali" onPress={kembali} />
          </Ruang>
        </ScrollView>
      </View>
    );
  }

  return (
    <Form
      key={kunci}
      kunci={kunci}
      lokal={muatan.lokal}
      draf={muatan.tanggal === hari ? muatan.draf : null}
      item={muatan.item}
      materiLalu={muatan.materiLalu}
      tanggal={muatan.tanggal}
      offline={muatan.offline}
    />
  );
}

function LayarMemuat() {
  return (
    <>
      <Kepala judul="Absen dan jurnal" sub="Memuat daftar siswa…" />
      <Ruang><Kerangka baris={6} /></Ruang>
    </>
  );
}

function Form({
  item,
  materiLalu: materiLaluJadwal,
  tanggal,
  offline,
  kunci,
  lokal,
  draf,
}: {
  kunci: string;
  lokal?: ItemAntrean;
  draf?: Draf | null;
  item: ItemJadwal;
  materiLalu?: MateriLalu;
  tanggal: string;
  offline: boolean;
}) {
  const { pengguna, zona } = useSaya();
  const p = item.pertemuan;
  const [kini, setKini] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setKini(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  const hariIni = tanggalDiZona(zona);
  const buka = jamBuka(item.waktu);
  const belumBuka = !!buka && tanggal === hariIni && jamDiZona(zona, kini) < buka;
  const bisaUbah = !belumBuka && (!p || (p.guruId === pengguna.id && !p.diperiksa)) && tanggal === hariIni;
  const bolehIsi = bisaUbah && pengguna.peran !== "ADMIN";
  const pengganti = !item.milikSaya;
  const antrean = useAntrean();
  const aktif = antrean.find(
    x => x.path === "/api/pertemuan" && x.body.tanggal === tanggal && x.body.jadwalId === item.id,
  );
  const body = lokal?.body;
  const absen = (body?.absensi ?? []) as {
    siswaId: string;
    status: StatusSiswa;
    keterangan?: string | null;
  }[];

  const jaringan = useNetInfo();
  const tanpaSinyal = offline || jaringan.isConnected === false || jaringan.isInternetReachable === false;
  const [isian, setIsian] = useState<Draf["isian"]>(() => {
    const salinan = Object.fromEntries(absen.map(a => [a.siswaId, a]));
    return Object.fromEntries(
      item.siswa.map(s => {
        const nilai = draf?.isian[s.id] ?? salinan[s.id] ?? p?.absensi?.[s.id];
        return [
          s.id,
          {
            status: nilai?.status ?? "H",
            keterangan: nilai?.keterangan ?? "",
          },
        ];
      }),
    );
  });
  const [materi, setMateri] = useState(
    draf?.materi ?? String(body ? body.materi ?? "" : p?.materi ?? ""),
  );
  const [kd, setKd] = useState(draf?.kd ?? String(body ? body.kd ?? "" : p?.kd ?? ""));
  const [catatan, setCatatan] = useState(
    draf?.catatan ?? String(body ? body.catatan ?? "" : p?.catatan ?? ""),
  );
  // Guru pengganti mengajarkan mapelnya sendiri, kecuali ia memilih mapel semula
  const ganti = pengganti ? item.pengganti : undefined;
  const [mapelId, setMapelId] = useState<string | null>(
    draf?.mapelId ?? (body?.mapelId as string | undefined) ?? p?.mapel?.id ?? ganti?.awal ?? null,
  );
  const [mapelGalat, setMapelGalat] = useState(false);
  const [pilihMapel, setPilihMapel] = useState(false);
  const pilihan = ganti?.pilihan.find(m => m.id === mapelId);
  const mapel = ganti ? pilihan : item.mapel;
  const materiLalu: MateriLalu | undefined = ganti ? pilihan?.materiLalu ?? undefined : materiLaluJadwal;
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: JenisPesan; teks: string } | null>(null);
  const [sebelum, setSebelum] = useState<Draf["isian"] | null>(null);
  const [tambahan, setTambahan] = useState(() => Boolean(kd || catatan));
  const daftar = useRef<FlatList<ItemJadwal["siswa"][number]>>(null);
  const kolomMateri = useRef<ComponentRef<typeof TextInput>>(null);

  const nilai = useMemo(() => ({ mapelId, materi, kd, catatan, isian }), [catatan, isian, kd, mapelId, materi]);
  const awal = useRef(nilai);
  const tertunda = useRef<Draf | null>(null);
  const selesai = useRef(false);
  const sibuk = useRef(false);
  const tulis = useRef(Promise.resolve());

  const flush = useMemo(
    () => () => {
      const d = tertunda.current;
      if (!d || selesai.current) return;
      tertunda.current = null;
      tulis.current = tulis.current
        .then(async () => {
          await simpanJson(kunci, d);
        })
        .catch(() => setPesan({ jenis: "galat", teks: "Draf gagal disimpan di HP." }));
    },
    [kunci],
  );

  useEffect(() => {
    if (!bolehIsi || selesai.current || nilai === awal.current) return;
    tertunda.current = nilai;
    const timer = setTimeout(flush, 350);
    return () => clearTimeout(timer);
  }, [bolehIsi, flush, nilai]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", state => {
      if (state !== "active") flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  const editable = bolehIsi && !proses && !selesai.current;
  const tidakHadir = useMemo(() => item.siswa.filter(s => isian[s.id].status !== "H"), [item.siswa, isian]);
  const rekap = useMemo(() => teksHadir(Object.values(isian).map(x => x.status)), [isian]);

  const gantiStatus = useCallback((id: string, status: StatusSiswa) => {
    if (!editable) return;
    getar();
    setSebelum(null);
    setIsian(lama => {
      const sekarang = lama[id];
      const berikutnya = sekarang.status === status ? "H" : status;
      return {
        ...lama,
        [id]: { status: berikutnya, keterangan: berikutnya === "H" ? "" : sekarang.keterangan },
      };
    });
  }, [editable]);

  async function kirim() {
    if (!mapel) {
      setMapelGalat(true);
      return;
    }
    if (!materi.trim()) return;
    if (tanggal !== tanggalDiZona(zona)) {
      setPesan({ jenis: "galat", teks: "Tanggal sudah berganti." });
      return;
    }

    setProses(true);
    setPesan(null);

    const hasil = await kirimAtauAntre(
      "/api/pertemuan",
      {
        idKlien: idBaru(),
        jadwalId: item.id,
        tanggal,
        ...(ganti ? { mapelId: mapel.id } : {}),
        materi: materi.trim(),
        kd: kd.trim() || null,
        catatan: catatan.trim() || null,
        diisiDiPerangkat: new Date().toISOString(),
        absensi: Object.entries(isian).map(([siswaId, x]) => ({
          siswaId,
          status: x.status,
          keterangan: x.keterangan.trim() || null,
        })),
      },
      `${mapel.nama}, ${item.kelas.nama} (${tanggal})`,
      lokal?.id,
      item,
    );

    if (hasil.status !== "ditolak") {
      selesai.current = true;
      getar("sukses");
      await tulis.current;
      await hapus(kunci);
      const akhir = hasil.status === "diantre" ? "tersimpan, terkirim sendiri nanti" : p ? "diperbarui" : "terkirim";
      kabarkan(`Absen ${item.kelas.nama} ${akhir}`, {
        label: "Ubah",
        lakukan: () => router.push({
          pathname: "/isi/[jadwalId]",
          params: { jadwalId: item.id, ...(hasil.status === "diantre" ? { antreanId: hasil.id } : {}) },
        }),
      });
      kembali();
      return;
    }

    setPesan({ jenis: "galat", teks: hasil.pesan });
    daftar.current?.scrollToOffset({ offset: 0 });
  }

  async function simpan() {
    if (!mapel) {
      setMapelGalat(true);
      return;
    }
    if (sibuk.current || selesai.current) return;
    sibuk.current = true;
    try {
      if (pengganti && !(await konfirmasi(
        "Guru pengganti",
        akhiriKalimat(`Anda menggantikan ${namaGuru} di kelas ${item.kelas.nama} dan mengajarkan ${mapel.nama}`),
      ))) return;
      await kirim();
    } catch {
      setPesan({ jenis: "galat", teks: "Gagal menyimpan di HP. Coba lagi." });
    } finally {
      sibuk.current = false;
      setProses(false);
    }
  }

  const adaMapel = !!mapel;
  const adaMateri = !!materi.trim();
  const namaGuru = tanpaGelar(item.guru.nama);
  const sub = pengganti
    ? `Menggantikan ${namaGuru}`
    : [singkatMapel(item.mapel.nama), item.tatapMukaKe ? `pertemuan ke-${item.tatapMukaKe}` : ""].filter(Boolean).join(", ");
  const petunjuk = belumBuka ? `Absennya bisa diisi mulai ${jamTitik(buka)}.`
    : p?.diperiksa ? "Sudah diperiksa kepala madrasah, jadi tidak bisa diubah."
      : p && p.guruId !== pengguna.id ? `Sudah diisi ${tanpaGelar(p.namaGuru)}, jadi hanya bisa dilihat.`
      : !bolehIsi ? "Hanya bisa dilihat."
        : tidakHadir.length ? `${tidakHadir.length} siswa ditandai tidak masuk.`
          : "Semua sudah ditandai hadir. Ketuk hanya yang tidak masuk.";
  const alasan = aktif?.galat ?? lokal?.galat;

  function hadirSemua() {
    if (sebelum) {
      setIsian(sebelum);
      setSebelum(null);
      return;
    }
    setSebelum(isian);
    setIsian(Object.fromEntries(item.siswa.map(s => [s.id, { status: "H", keterangan: "" }])));
  }

  // Yang tidak mengampu mapel ditawari semua mapel: terlalu panjang untuk dijajarkan
  const banyakMapel = (ganti?.pilihan.length ?? 0) > 4;
  const ubahMapel = (id: string) => { getar(); setMapelId(id); setMapelGalat(false); setPilihMapel(false); };

  function aksiKaki() {
    if (adaMapel && adaMateri) {
      void simpan();
      return;
    }
    daftar.current?.scrollToOffset({ offset: item.siswa.length * TINGGI_BARIS, animated: false });
    if (adaMapel) requestAnimationFrame(() => kolomMateri.current?.focus());
    else if (banyakMapel) setPilihMapel(true);
    else setMapelGalat(true);
  }

  const jurnal = <>
    <GarisGanda />
    {(!belumBuka || !!p) && <>
      <JudulBagian>Jurnal hari ini</JudulBagian>
      <Ruang style={gaya.jurnal}>
        {ganti && ganti.pilihan.length > 1 && (
          <View accessibilityRole="radiogroup" style={{ gap: 6 }}>
            {banyakMapel ? <Pemilih label="Mapel yang Anda ajarkan" nilai={mapel?.nama ?? "Pilih mapel"} onPress={() => { if (editable) setPilihMapel(true); }} />
              : <T berat={600}>Mapel yang Anda ajarkan</T>}
            {!banyakMapel && ganti.pilihan.map(m => {
              const dipilih = m.id === mapelId;
              const jenis = m.id === item.mapel.id ? "mapel semula" : "mapel Anda";
              return (
                <Pressable key={m.id} accessibilityRole="radio" accessibilityLabel={`${m.nama}, ${jenis}`}
                  accessibilityState={{ checked: dipilih, disabled: !editable }} disabled={!editable}
                  style={[gaya.mapel, dipilih && { borderColor: W.utama }]}
                  onPress={() => ubahMapel(m.id)}>
                  <Ionicons name={dipilih ? "radio-button-on" : "radio-button-off"} size={22} color={dipilih ? W.utamaTua : W.redup} />
                  <T berat={700} ukuran={16} style={{ flexShrink: 1 }}>{singkatMapel(m.nama)}</T>
                  <T redup ukuran={14.5} style={{ flexShrink: 0 }}>{jenis}</T>
                </Pressable>
              );
            })}
            {mapelGalat && <Tanda nada="salah" teks="Pilih mapel yang Anda ajarkan." />}
          </View>
        )}
        {bolehIsi ? (
          <View style={{ gap: 6 }}>
            <T berat={600} ukuran={15}>Materi yang diajarkan</T>
            <TextInput ref={kolomMateri} accessibilityLabel="Materi yang diajarkan" multiline editable={editable}
              value={materi} onChangeText={setMateri} style={[gaya.masukan, gaya.materi, huruf(500)]}
              placeholderTextColor={W.redup}
              placeholder={`Contoh: ${materiLalu?.materi.trim() || "Pecahan senilai"}`} />
          </View>
        ) : <T>{materi || "Materi belum diisi"}</T>}
        {editable && !adaMateri && !!materiLalu?.materi.trim() && (
          <Pressable accessibilityRole="button" style={gaya.lalu}
            onPress={() => { getar(); setMateri(materiLalu.materi); }}>
            <Ionicons name="arrow-undo" size={18} color={W.utamaTua} />
            <T style={{ flex: 1, color: W.utamaTua }}>Lanjutkan materi lalu: <T berat={700}>{materiLalu.materi}</T></T>
          </Pressable>
        )}
        <T berat={700} ukuran={16}>{tidakHadir.length ? "Siswa tidak masuk" : "Semua siswa hadir"}</T>
        {tidakHadir.map(siswa => {
          const { status, keterangan } = isian[siswa.id];
          if (status === "H") return null;
          return (
            <View key={siswa.id} style={gaya.tidakHadir}>
              <View style={gaya.identitas}>
                <T berat={600} style={{ flex: 1 }}>{siswa.nama}</T>
                <Cap status={status} teks={LABEL_STATUS_SISWA[status]} />
              </View>
              {bolehIsi ? (
                <Masukan label={`Keterangan ${siswa.nama}`} sembunyikanLabel editable={editable}
                  placeholder="Keterangan, boleh kosong" value={keterangan} style={gaya.masukan}
                  onChangeText={teks => {
                    setSebelum(null);
                    setIsian(lama => ({ ...lama, [siswa.id]: { ...lama[siswa.id], keterangan: teks } }));
                  }} />
              ) : <T redup ukuran={14.5}>{keterangan || "Tanpa keterangan"}</T>}
            </View>
          );
        })}
        {tambahan ? <>
          <Masukan label="KD atau tujuan pembelajaran" placeholder="Boleh kosong"
            editable={editable} value={kd} onChangeText={setKd} style={gaya.masukan} />
          <Masukan label="Catatan untuk kepala madrasah" placeholder="Boleh kosong" multiline
            editable={editable} value={catatan} onChangeText={setCatatan} style={gaya.masukan} />
        </> : bolehIsi && (
          <Tombol jenis="teks" judul="Tambah KD atau catatan" onPress={() => setTambahan(true)} nonaktif={!editable} />
        )}
      </Ruang>
    </>}
  </>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: W.putih }} behavior="padding">
      <Kepala judul={item.kelas.nama} sub={sub} />
      <View style={gaya.petunjuk}>
        <T redup ukuran={15} style={{ flex: 1 }}>{petunjuk}</T>
        {bolehIsi && (!!tidakHadir.length || !!sebelum) && (
          <Tombol jenis="teks" judul={sebelum ? "Urungkan" : "Hadir semua"} onPress={hadirSemua} nonaktif={!editable} />
        )}
      </View>
      {(pesan || alasan || (bolehIsi && !!draf)) && (
        <Ruang style={{ paddingTop: 0, paddingBottom: 8, gap: 4 }}>
          {pesan ? <Pesan {...pesan} /> : !!alasan && <Pesan jenis="galat" teks={alasan} />}
          {bolehIsi && !!draf && <T redup ukuran={14.5}>Melanjutkan isian yang belum dikirim.</T>}
        </Ruang>
      )}
      <KopTabel />
      <FlatList
        ref={daftar}
        data={item.siswa}
        getItemLayout={(_, index) => ({ index, length: TINGGI_BARIS, offset: index * TINGGI_BARIS })}
        keyExtractor={siswa => siswa.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Ruang><T redup>Belum ada siswa di kelas ini.</T></Ruang>}
        ListFooterComponent={jurnal}
        renderItem={({ item: siswa, index }) => (
          <BarisSiswa id={siswa.id} nama={siswa.nama} nomor={index + 1}
            status={belumBuka ? undefined : isian[siswa.id].status} editable={editable} onUbah={gantiStatus} />
        )}
      />
      {/* Di bawah daftar, supaya nama siswa tidak bergeser saat sinyal hilang sewaktu guru mengetuk */}
      {bolehIsi && (tanpaSinyal || (!!aktif && !alasan)) && (
        <View style={gaya.sinyal}>
          <Tanda nada="perhatian" ikon={tanpaSinyal ? "cloud-offline-outline" : "time"}
            teks={tanpaSinyal ? "Tidak ada sinyal. Isian tetap tersimpan dan terkirim sendiri nanti." : "Isian sebelumnya masih menunggu sinyal."} />
        </View>
      )}
      {bolehIsi && (
        <Kaki judul={rekap} sub={adaMateri ? "Materi sudah diisi" : "Materi belum diisi"}
          tombol={{
            judul: !adaMapel ? "Pilih mapel" : !adaMateri ? "Isi materi" : p ? "Simpan" : "Kirim",
            ikon: adaMapel && adaMateri ? "send" : "arrow-down",
            onPress: aksiKaki, nonaktif: !item.siswa.length, memuat: proses,
          }} />
      )}
      {ganti && banyakMapel && (
        <Lembar buka={pilihMapel} judul="Mapel yang Anda ajarkan" onTutup={() => setPilihMapel(false)}>
          {[...ganti.pilihan].sort((a, b) => Number(b.id === item.mapel.id) - Number(a.id === item.mapel.id)).map(m => (
            <Opsi key={m.id} teks={m.id === item.mapel.id ? `${m.nama} (mapel semula)` : m.nama} dipilih={m.id === mapelId} onPress={() => ubahMapel(m.id)} />
          ))}
        </Lembar>
      )}
    </KeyboardAvoidingView>
  );
}

const TINGGI_BARIS = 50;
const WARNA_STATUS = {
  H: [W.utamaMuda, W.utamaTua],
  S: [W.biru, W.putih],
  I: [W.emas, W.emasTua],
  A: [W.merah, W.putih],
};

const KopTabel = memo(function KopTabel() {
  return <View>
    <View style={gaya.kop}>
      <T berat={700} ukuran={12.5} redup style={gaya.nomor}>No</T>
      <T berat={700} ukuran={12.5} redup style={[gaya.nama, { paddingVertical: 7 }]}>Nama siswa</T>
      {URUTAN.map(status => (
        <T key={status} berat={700} ukuran={12.5} redup style={gaya.kolomKop}>{LABEL_STATUS_SISWA[status]}</T>
      ))}
    </View>
    <GarisGanda />
  </View>;
});

const BarisSiswa = memo(function BarisSiswa({ id, nama, nomor, status, editable, onUbah }: {
  id: string; nama: string; nomor: number; status?: StatusSiswa; editable: boolean;
  onUbah: (id: string, status: StatusSiswa) => void;
}) {
  const tidakMasuk = status !== undefined && status !== "H";
  return (
    <View style={[gaya.baris, tidakMasuk && { backgroundColor: "#F5F7F6" }]}>
      <T ukuran={14} redup style={gaya.nomor}>{nomor}</T>
      <View style={gaya.nama}>
        <T ukuran={15.5} numberOfLines={2} berat={tidakMasuk ? 800 : 600} style={{ lineHeight: 19 }}>{nama}</T>
      </View>
      {URUTAN.map(huruf => {
        const dipilih = huruf === status;
        const [latar, warna] = WARNA_STATUS[huruf];
        return (
          <Pressable key={huruf} accessibilityRole="button" accessibilityLabel={`${nama}, ${LABEL_STATUS_SISWA[huruf]}`}
            accessibilityState={{ selected: dipilih, disabled: !editable }} disabled={!editable}
            onPress={() => onUbah(id, huruf)} style={gaya.kolom}>
            {({ pressed }) => (
              <View style={[gaya.kotak, dipilih && { backgroundColor: latar }, pressed && { opacity: 0.7 }]}>
                <T ukuran={16} berat={dipilih ? 800 : 600} style={{ color: dipilih ? warna : "#64736D" }}>{huruf}</T>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});

const gaya = StyleSheet.create({
  sinyal: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: W.kuningMuda },
  petunjuk: { height: 62, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  kop: { flexDirection: "row", borderTopWidth: 1, borderColor: W.garis },
  baris: { height: TINGGI_BARIS, flexDirection: "row", borderBottomWidth: 1, borderColor: W.garis },
  nomor: { width: 34, textAlign: "center", textAlignVertical: "center", alignSelf: "center" },
  nama: { flex: 1, minWidth: 0, paddingLeft: 8, paddingRight: 6, justifyContent: "center", borderLeftWidth: 1, borderColor: "#E6EBE9" },
  kolom: { width: 44, alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderColor: "#E6EBE9" },
  kolomKop: { width: 44, paddingVertical: 7, textAlign: "center", borderLeftWidth: 1, borderColor: "#E6EBE9" },
  kotak: { width: 36, height: 38, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  jurnal: { paddingTop: 0, paddingBottom: 28, gap: 12 },
  mapel: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 48, paddingHorizontal: 14, borderWidth: 1.5, borderRadius: 12, borderColor: "#B7C4BE" },
  masukan: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5 },
  materi: { minHeight: 68, borderColor: "#9FB0A8", color: W.teks, fontSize: 16, textAlignVertical: "top" },
  lalu: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: W.utamaMuda },
  tidakHadir: { gap: 7, paddingTop: 10, borderTopWidth: 1, borderColor: W.garis },
  identitas: { flexDirection: "row", alignItems: "center", gap: 8 },
});
