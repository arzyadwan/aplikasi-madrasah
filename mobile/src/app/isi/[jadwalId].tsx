import { StatusBar } from "expo-status-bar";
import { useNetInfo } from "@react-native-community/netinfo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GalatJaringan, GalatServer, minta } from "@/lib/api";
import { idBaru, isiAntrean, kirimAtauAntre, useAntrean, type ItemAntrean } from "@/lib/antrean";
import { cacheHariIni } from "@/lib/hari-ini";
import { konfirmasi } from "@/lib/konfirmasi";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { bacaJson, hapus, simpanJson } from "@/lib/penyimpanan";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_SISWA, type ItemJadwal, type ResponsHariIni, type StatusSiswa } from "@/lib/tipe";
import { singkatMapel } from "@/lib/nama";
import { formatTanggal, jamBuka, jamDiZona, jamTitik, tambahHari, tanggalDiZona, teksJam } from "@/lib/waktu";
import { getar, HeroSub, Kerangka } from "@/components/v2";
import { Daftar, Judul, Masukan, Pesan, T, TiraiStatus, Tombol, W, type JenisPesan } from "@/components/ui";
import { Ket, WARNA_SISWA } from "@/components/jam";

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
        <ScrollView contentContainerStyle={gaya.layar}>
          <StatusBar style="dark" />
          <HeroSub terang judul="Absen dan Jurnal" />
          <Pesan
            jenis="galat"
            teks={
              muatan.offline
                ? "Jadwal ini belum tersimpan di HP. Sambungkan internet lalu coba lagi."
                : muatan.galat ?? "Jadwal tidak ditemukan untuk hari ini."
            }
          />
          <Tombol jenis="garis" judul="Kembali" onPress={() => router.back()} />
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
    <ScrollView contentContainerStyle={gaya.layar}>
      <StatusBar style="dark" />
      <HeroSub terang judul="Absen dan Jurnal" sub="Memuat daftar siswa…" />
      <Kerangka baris={6} />
    </ScrollView>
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
  const { bottom } = useSafeAreaInsets();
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
  const keteranganJaringan = offline || jaringan.isConnected === false || jaringan.isInternetReachable === false
    ? "Offline" : jaringan.isConnected ? "Terhubung" : "Memeriksa koneksi";
  const [langkah, setLangkah] = useState<"siswa" | "materi">("siswa");
  const [isian, setIsian] = useState<Draf["isian"]>(() => {
    const salinan = Object.fromEntries(absen.map(a => [a.siswaId, a]));
    return Object.fromEntries(
      item.siswa.map(s => {
        const nilai = draf?.isian[s.id] ?? salinan[s.id] ?? p?.absensi[s.id];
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
  const pilihan = ganti?.pilihan.find(m => m.id === mapelId);
  const mapel = ganti ? pilihan : item.mapel;
  const namaMapel = mapel ? singkatMapel(mapel.nama) : `Menggantikan ${singkatMapel(item.mapel.nama)}`;
  const tatapMukaKe = ganti ? pilihan?.tatapMukaKe : item.tatapMukaKe;
  const materiLalu: MateriLalu | undefined = ganti ? pilihan?.materiLalu ?? undefined : materiLaluJadwal;
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: JenisPesan; teks: string } | null>(null);
  const [siswaCatatan, setSiswaCatatan] = useState<ItemJadwal["siswa"][number] | null>(null);
  const [sebelum, setSebelum] = useState<Draf["isian"] | null>(null);
  const [materiGalat, setMateriGalat] = useState(false);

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

  useEffect(() => {
    if (langkah !== "materi") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setLangkah("siswa");
      return true;
    });
    return () => sub.remove();
  }, [langkah]);

  const rekap = useMemo(() => {
    const hasil: Record<StatusSiswa, number> = { H: 0, S: 0, I: 0, A: 0 };
    Object.values(isian).forEach(x => {
      hasil[x.status]++;
    });
    return hasil;
  }, [isian]);

  const ringkas = URUTAN.slice(1)
    .filter(status => rekap[status] > 0)
    .map(status => `${rekap[status]} ${LABEL_STATUS_SISWA[status].toLowerCase()}`)
    .join(", ");

  const editable = bolehIsi && !proses && !selesai.current;
  const adaTidakHadir = rekap.S + rekap.I + rekap.A > 0;
  const materiLaluTerlaluLama =
    Boolean(materiLalu?.tanggal) &&
    tambahHari(materiLalu?.tanggal ?? hariIni, 7) < hariIni;
  const labelMateriLalu = materiLaluTerlaluLama
    ? "Lanjutkan materi sebelumnya"
    : "Lanjutkan materi pekan lalu";

  function gantiStatus(id: string, status: StatusSiswa) {
    if (!editable) return;
    getar();
    setSebelum(null);
    setIsian(lama => {
      const sekarang = lama[id];
      const berikutnya = sekarang.status === status ? "H" : status;
      return {
        ...lama,
        [id]: {
          status: berikutnya,
          keterangan: berikutnya === "H" ? "" : sekarang.keterangan,
        },
      };
    });
  }

  function bukaKeterangan(siswa: ItemJadwal["siswa"][number]) {
    setSiswaCatatan(siswa);
  }

  async function kirim() {
    if (!mapel) {
      setMapelGalat(true);
      return;
    }
    if (!materi.trim()) {
      setMateriGalat(true);
      return;
    }
    if (tanggal !== tanggalDiZona(zona)) {
      setPesan({ jenis: "galat", teks: "Tanggal sudah berganti." });
      return;
    }

    setMateriGalat(false);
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
      router.replace({
        pathname: "/terkirim",
        params: {
          jadwalId: item.id,
          kelas: item.kelas.nama,
          hadir: String(rekap.H),
          ringkas,
          ...(hasil.status === "diantre" ? { antreanId: hasil.id } : {}),
        },
      });
      return;
    }

    setPesan({ jenis: "galat", teks: hasil.pesan });
  }

  async function simpan() {
    if (!mapel) {
      setMapelGalat(true);
      return;
    }
    if (
      pengganti &&
      !(await konfirmasi(
        "Guru pengganti",
        akhiriKalimat(
          `Anda menggantikan ${item.guru.nama.split(",")[0]} di kelas ${item.kelas.nama} dan mengajarkan ${mapel.nama}`,
        ),
      ))
    ) {
      return;
    }
    if (sibuk.current || selesai.current) return;
    sibuk.current = true;
    try {
      await kirim();
    } catch {
      setPesan({ jenis: "galat", teks: "Gagal menyimpan di HP. Coba lagi." });
    } finally {
      sibuk.current = false;
      setProses(false);
    }
  }

  const judulPertemuan = `${item.kelas.nama} · ${namaMapel}`;
  const subPertemuan = `${formatTanggal(tanggal).replace(/ \d{4}$/, "")} · Jam ${teksJam(item.jamMulai, item.jamSelesai)}`;
  const indikatorLangkah = bolehIsi ? (
    <View accessibilityLabel={langkah === "siswa" ? "Langkah 1 dari 2, Absen Siswa" : "Langkah 2 dari 2, Jurnal"} style={gaya.langkah}>
      <View style={gaya.tahap}>
        <View style={[gaya.lingkaran, gaya.lingkaranAktif]}>
          {langkah === "materi" ? <Ionicons name="checkmark" size={18} color={W.putih} /> : <T tebal style={{ color: W.putih }}>1</T>}
        </View>
        <T tebal ukuran={13}>1. Absen Siswa</T>
      </View>
      <View style={[gaya.penghubung, langkah === "materi" && { backgroundColor: W.utama }]} />
      <View style={gaya.tahap}>
        <View style={[gaya.lingkaran, langkah === "materi" && gaya.lingkaranAktif]}>
          <T tebal style={{ color: langkah === "materi" ? W.putih : W.redup }}>2</T>
        </View>
        <T tebal ukuran={13}>2. Jurnal</T>
      </View>
    </View>
  ) : <T redup ukuran={13}>Rincian pertemuan</T>;

  function barisSiswa({
    item: siswa,
    index,
  }: {
    item: ItemJadwal["siswa"][number];
    index: number;
  }) {
    const nilaiSiswa = isian[siswa.id];
    const tidakHadirSiswa = nilaiSiswa.status !== "H";

    return (
      <View style={[gaya.barisSiswa, index < item.siswa.length - 1 && gaya.garis]}>
        <View style={gaya.identitasSiswa}>
          <T numberOfLines={2} ukuran={15} tebal>
            {siswa.nama}
          </T>
          {!!siswa.nis && <T redup ukuran={12}>NIS {siswa.nis}</T>}
          {tidakHadirSiswa ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                nilaiSiswa.keterangan
                  ? `Ubah keterangan ${siswa.nama}`
                  : `Tambah keterangan ${siswa.nama}`
              }
              onPress={() => bukaKeterangan(siswa)}
              style={gaya.tautan}
            >
              <T ukuran={13} style={{ color: W.utama }}>
                {nilaiSiswa.keterangan || "+ Tambah keterangan"}
              </T>
            </Pressable>
          ) : null}
        </View>
        <View style={gaya.tombolStatus}>
          {URUTAN.map(status => {
            const aktifStatus = nilaiSiswa.status === status;
            return (
              <Pressable
                key={status}
                accessibilityRole="button"
                accessibilityLabel={`${siswa.nama}, ${LABEL_STATUS_SISWA[status]}`}
                accessibilityState={{ selected: aktifStatus, disabled: !editable }}
                disabled={!editable}
                onPress={() => gantiStatus(siswa.id, status)}
                style={({ pressed }) => [
                  gaya.tombolStatusSiswa,
                  { backgroundColor: aktifStatus ? status === "I" ? W.kuningMuda : WARNA_SISWA[status].kuat : W.putih },
                  pressed && editable ? { opacity: 0.72 } : null,
                  !editable ? { opacity: 0.62 } : null,
                ]}
              >
                <T tebal ukuran={14} style={{ color: aktifStatus ? status === "I" ? W.kuning : W.putih : W.redup }}>
                  {status}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  if (langkah === "siswa") {
    return (
      <View style={{ flex: 1, backgroundColor: W.latar }}>
        <Daftar
          data={item.siswa}
          renderItem={barisSiswa}
          contentContainerStyle={{ paddingHorizontal: 0, paddingTop: 0, gap: 0 }}
          ListEmptyComponent={
            <View style={{ padding: 16 }}>
              <T redup>Belum ada siswa di kelas ini.</T>
            </View>
          }
        >
            <View style={{ gap: 12, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
              <HeroSub terang judul={judulPertemuan} sub={subPertemuan} />
              {indikatorLangkah}
              {!!tatapMukaKe && <T redup ukuran={12}>Tatap muka ke-{tatapMukaKe}</T>}
              <View style={{ gap: 8 }}>
                {pengganti && (
                  <T tebal ukuran={14} style={{ color: W.kuning }}>
                    Anda menggantikan {item.guru.nama.split(",")[0]}, {singkatMapel(item.mapel.nama)}.
                  </T>
                )}
                {bolehIsi ? (
                  // Tinggi tetap: daftar siswa tidak boleh bergeser saat guru sedang menekan
                  <View style={gaya.petunjuk}>
                    <T redup ukuran={14} style={{ flex: 1 }}>
                      Semua dianggap hadir. Tekan hanya yang tidak masuk.
                    </T>
                    {editable && (adaTidakHadir || sebelum) && (
                      <Tombol
                        jenis="teks"
                        judul={adaTidakHadir ? "Semua hadir" : "Urungkan"}
                        onPress={() => {
                          if (!adaTidakHadir && sebelum) {
                            setIsian(sebelum);
                            setSebelum(null);
                            return;
                          }
                          setSebelum(isian);
                          setIsian(Object.fromEntries(item.siswa.map(s => [s.id, { status: "H", keterangan: "" }])));
                        }}
                      />
                    )}
                  </View>
                ) : (
                  <Pesan jenis="info" teks={belumBuka ? `Pelajaran ini belum dimulai. Absennya bisa diisi mulai pukul ${jamTitik(buka)}.` : "Hanya bisa dilihat. Isian ini tidak dapat diubah."} />
                )}
                {bolehIsi && !!draf && <Pesan jenis="antre" teks="Melanjutkan isian yang belum dikirim." />}
                {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
                {offline && <Pesan jenis="antre" teks="Mode offline. Perubahan tersimpan di HP." />}
                {aktif && !aktif.galat && (
                  <Pesan jenis="antre" teks="Isian ini masih menunggu dikirim." />
                )}
              </View>
            </View>
        </Daftar>
        {bolehIsi && <T redup ukuran={12} style={gaya.catatanPersen}>% Hadir dihitung dari pertemuan yang mencatat siswa ini.</T>}
        <View style={[gaya.kakiPutih, { paddingBottom: Math.max(12, bottom) }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T tebal ukuran={15}>
              {belumBuka && !p ? `${item.siswa.length} siswa` : `${rekap.H} hadir dari ${item.siswa.length}`}
            </T>
            <T redup ukuran={13}>{belumBuka && !p ? "Belum diabsen" : ringkas || "Semua siswa hadir"}</T>
          </View>
          <Tombol
            judul={bolehIsi ? "Lanjut ke jurnal" : belumBuka ? `Dibuka ${jamTitik(buka)}` : "Lihat jurnal"}
            onPress={() => setLangkah("materi")}
            nonaktif={!item.siswa.length || (belumBuka && !p)}
          />
        </View>
        <TiraiStatus />
        <StatusBar style="dark" />
        <Modal
          visible={!!siswaCatatan}
          transparent
          animationType="fade"
          onRequestClose={() => setSiswaCatatan(null)}
        >
          <KeyboardAvoidingView
            style={gaya.lapisan}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            {siswaCatatan && (
              <ScrollView
                style={gaya.dialog}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ padding: 16, gap: 12 }}
              >
                <Judul kecil>{siswaCatatan.nama}</Judul>
                <T redup>{LABEL_STATUS_SISWA[isian[siswaCatatan.id].status]}</T>
                <Masukan
                  label="Keterangan siswa"
                  multiline
                  editable={editable}
                  value={isian[siswaCatatan.id].keterangan}
                  onChangeText={keterangan => {
                    const id = siswaCatatan.id;
                    setSebelum(null);
                    setIsian(lama => ({ ...lama, [id]: { ...lama[id], keterangan } }));
                  }}
                />
                <Tombol judul="Selesai" onPress={() => setSiswaCatatan(null)} />
              </ScrollView>
            )}
          </KeyboardAvoidingView>
        </Modal>
      </View>
    );
  }

  const tidakHadir = item.siswa.filter(s => isian[s.id].status !== "H");

  return (
    <View style={{ flex: 1, backgroundColor: W.latar }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[gaya.layar, { paddingBottom: 24 }]}
        >
          <HeroSub terang onKembali={() => setLangkah("siswa")} judul={judulPertemuan} sub={subPertemuan} />
          {indikatorLangkah}
          {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
          {offline && <Pesan jenis="antre" teks="Mode offline. Isian akan dikirim saat internet tersedia." />}
          {ganti && ganti.pilihan.length > 1 && (
            <View style={gaya.kartuForm}>
              <Judul kecil>Mapel yang Anda ajarkan</Judul>
              <View accessibilityRole="radiogroup" style={gaya.pilihanMapel}>
                {ganti.pilihan.map(m => {
                  const dipilih = m.id === mapelId;
                  return (
                    <Pressable
                      key={m.id}
                      accessibilityRole="radio"
                      accessibilityLabel={m.id === item.mapel.id ? `${m.nama}, mapel semula` : m.nama}
                      accessibilityState={{ checked: dipilih, disabled: !editable }}
                      disabled={!editable}
                      onPress={() => {
                        getar();
                        setMapelId(m.id);
                        setMapelGalat(false);
                      }}
                      style={[gaya.mapel, dipilih && { backgroundColor: W.utama, borderColor: W.utama }, !editable && !dipilih && { opacity: 0.62 }]}
                    >
                      <T ukuran={14} berat={dipilih ? 700 : 600} style={{ color: dipilih ? W.putih : W.teks }}>
                        {singkatMapel(m.nama)}{m.id === item.mapel.id ? " (semula)" : ""}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
              {mapelGalat && (
                <T ukuran={13} style={{ color: W.merah }}>
                  Pilih mapel yang Anda ajarkan.
                </T>
              )}
              <T redup ukuran={13}>
                Pilih {singkatMapel(item.mapel.nama)} kalau Anda hanya menjalankan tugas dari {item.guru.nama.split(",")[0]}.
              </T>
            </View>
          )}

          {!materi.trim() && materiLalu?.materi.trim() && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${labelMateriLalu}: ${materiLalu.materi}`}
              onPress={() => {
                getar();
                setMateri(materiLalu.materi);
                setMateriGalat(false);
                setPesan(null);
              }}
              style={({ pressed }) => [gaya.materiLalu, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="refresh" size={22} color={W.utama} />
              <View style={{ flex: 1 }}>
                <T ukuran={13} tebal style={{ color: W.utama }}>{labelMateriLalu}</T>
                <T ukuran={15} tebal numberOfLines={2}>{materiLalu.materi}</T>
              </View>
            </Pressable>
          )}

          <View style={gaya.formJurnal}>
            <Masukan
              label="Materi Pertemuan"
              multiline
              editable={bolehIsi && !proses}
              value={materi}
              onChangeText={nilaiBaru => {
                setMateri(nilaiBaru);
                setMateriGalat(false);
              }}
              placeholder="Contoh: Pecahan senilai"
              style={[gaya.masukanMateri, materiGalat && { borderColor: W.merah }]}
            />
            {materiGalat && (
              <T ukuran={13} style={{ color: W.merah }}>
                Materi yang diajarkan wajib diisi.
              </T>
            )}
            <Masukan
              label="KD / Tujuan Pembelajaran"
              multiline
              style={gaya.masukanPanjang}
              editable={bolehIsi && !proses}
              value={kd}
              onChangeText={setKd}
              placeholder="Contoh: 3.1"
            />
            <Masukan
              label="Catatan Tambahan (opsional)"
              multiline
              style={gaya.masukanPanjang}
              editable={bolehIsi && !proses}
              value={catatan}
              onChangeText={setCatatan}
              placeholder="Catatan untuk kepala madrasah"
            />
          </View>

          <View style={gaya.kartuForm}>
            <Judul kecil>
              {tidakHadir.length ? `${tidakHadir.length} siswa tidak hadir` : "Semua siswa hadir"}
            </Judul>
            <T ukuran={14}>Hadir: {rekap.H}, Sakit: {rekap.S}, Izin: {rekap.I}, Alpa: {rekap.A}</T>
            {tidakHadir.map((siswa, i) => {
              const nilaiSiswa = isian[siswa.id];
              return (
                <View key={siswa.id} style={[gaya.barisTidakHadir, i === tidakHadir.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T numberOfLines={2} ukuran={15} tebal>
                      {siswa.nama}
                    </T>
                    <T redup ukuran={13}>
                      {nilaiSiswa.keterangan || "Tanpa keterangan"}
                    </T>
                  </View>
                  <Ket jenis={nilaiSiswa.status === "H" ? "ok" : nilaiSiswa.status} teks={LABEL_STATUS_SISWA[nilaiSiswa.status]} />
                </View>
              );
            })}
          </View>
        </ScrollView>
        <TiraiStatus />

        <View style={[gaya.kakiMateri, { paddingBottom: Math.max(12, bottom) }]}>
          {bolehIsi ? (
            <View style={gaya.aksiJurnal}>
              <View style={{ flex: 1 }}>
                <T redup ukuran={12}>● {keteranganJaringan}</T>
                <T redup ukuran={12}>● Draf otomatis</T>
              </View>
              <Tombol judul="Kirim Pertemuan" onPress={() => void simpan()} memuat={proses} nonaktif={!item.siswa.length} />
            </View>
          ) : (
            <Tombol
              jenis="garis"
              judul="Kembali ke daftar siswa"
              onPress={() => setLangkah("siswa")}
            />
          )}
        </View>
      </KeyboardAvoidingView>
      <StatusBar style="dark" />
    </View>
  );
}

const gaya = StyleSheet.create({
  langkah: { flexDirection: "row", alignItems: "flex-start", alignSelf: "center", marginVertical: 8 },
  tahap: { minWidth: 82, alignItems: "center", gap: 6 },
  lingkaran: { width: 34, height: 34, borderRadius: 17, backgroundColor: W.garis, alignItems: "center", justifyContent: "center" },
  lingkaranAktif: { backgroundColor: W.utama },
  penghubung: { height: 2, width: 68, backgroundColor: W.garis, marginTop: 16 },
  aksiJurnal: { flexDirection: "row", alignItems: "center", gap: 8 },
  formJurnal: { gap: 14 },
  catatanPersen: { paddingHorizontal: 16, paddingVertical: 6, textAlign: "center" },
  masukanMateri: { minHeight: 44, borderRadius: 8 },
  masukanPanjang: { minHeight: 82, borderRadius: 8 },
  layar: { padding: 16, gap: 12, backgroundColor: W.latar, flexGrow: 1 },
  barisSiswa: {
    minHeight: 60,
    width: "100%",
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: W.putih,
  },
  identitasSiswa: { flex: 1, minWidth: 0, justifyContent: "center" },
  tautan: { minHeight: 28, justifyContent: "center", alignSelf: "flex-start" },
  tombolStatus: { flexDirection: "row", gap: 4 },
  tombolStatusSiswa: {
    width: 42,
    height: 44,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: W.garis,
    alignItems: "center",
    justifyContent: "center",
  },
  garis: { borderBottomWidth: 1, borderBottomColor: "#EDF2EF" },
  petunjuk: { height: 48, flexDirection: "row", alignItems: "center", gap: 12 },
  kakiPutih: {
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: W.putih,
    borderTopWidth: 1,
    borderTopColor: W.garis,
  },
  kakiMateri: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: W.putih,
    borderTopWidth: 1,
    borderTopColor: W.garis,
  },
  materiLalu: {
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: W.utama,
    backgroundColor: W.putih,
  },
  kartuForm: {
    padding: 16,
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: W.garis,
    backgroundColor: W.putih,
  },
  pilihanMapel: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mapel: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: W.garis,
    backgroundColor: W.putih,
  },
  barisTidakHadir: {
    minHeight: 60,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EDF2EF",
  },
  lapisan: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
    backgroundColor: "rgba(16,32,27,0.45)",
  },
  dialog: {
    flexGrow: 0,
    maxHeight: "90%",
    borderRadius: 14,
    backgroundColor: W.putih,
  },
});
