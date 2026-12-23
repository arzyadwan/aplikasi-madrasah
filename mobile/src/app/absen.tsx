import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { FotoAman } from "@/components/foto-aman";
import { HeroSub, KartuDaftar, BarisDaftar } from "@/components/v2";
import { Ket } from "@/components/jam";
import { idBaru, kirimAtauAntre, useAntrean, useBuktiAbsen, type ItemAntrean } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { namaPanggilan } from "@/lib/nama";
import { useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type StatusGuru } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, jarakMeter, tanggalDiZona } from "@/lib/waktu";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Kartu, Layar, Masukan, Memuat, Pesan, T, Tombol, W, type JenisPesan } from "@/components/ui";

type Lokasi = {
  lat: number;
  lng: number;
  akurasi: number;
};

type StatusLokasi = "mencari" | "siap" | "luar" | "galat" | "izin";

async function siapkanFoto(uri: string): Promise<string> {
  const ctx = ImageManipulator.ImageManipulator.manipulate(uri);
  ctx.resize({ width: 640 });
  const gambar = await ctx.renderAsync();
  const hasil = await gambar.saveAsync({
    format: ImageManipulator.SaveFormat.JPEG,
    compress: 0.6,
    base64: true,
  });
  return `data:image/jpeg;base64,${hasil.base64}`;
}

function jarakTeks(meter: number) {
  return meter >= 1000
    ? `${(meter / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`
    : `${meter} meter`;
}

export default function AbsenSaya() {
  const { zona, pengguna } = useSaya();
  const { data, memuat, offline, galat, muat } = useHariIni();
  const { antreanId } = useLocalSearchParams<{ antreanId?: string }>();
  const antrean = useAntrean();
  const bukti = useBuktiAbsen();
  const tanggal = tanggalDiZona(zona);

  useSegarkan(muat);

  useEffect(() => {
    if (bukti === tanggal) void muat();
  }, [bukti, tanggal, muat]);

  const lokal = antrean.find(
    (item) =>
      item.id === antreanId &&
      item.path === "/api/absen-guru" &&
      item.body.tanggal === tanggal,
  ) ?? [...antrean]
    .reverse()
    .find((item) => item.path === "/api/absen-guru" && item.body.tanggal === tanggal);

  if (!lokal && !data && memuat) return <Memuat />;

  const absen = data?.data.tanggal === tanggal ? data.absenSaya : null;
  const perluPerbaikan = !!lokal?.galat && (!antreanId || lokal.id === antreanId);
  const tercatat = !!absen && !perluPerbaikan;
  const bukaForm =
    !tercatat &&
    bukti !== tanggal &&
    (!lokal || !!lokal.galat) &&
    (!!lokal?.galat || data?.data.tanggal === tanggal);

  if (bukaForm) {
    return (
      <FormAbsen
        key={lokal?.id ?? tanggal}
        lokal={lokal}
        tanggal={tanggal}
        memuat={memuat}
        onSelesai={muat}
      />
    );
  }

  if (absen && tercatat) {
    return (
      <>
        <ScrollView
          style={{ flex: 1, backgroundColor: W.latar }}
          contentContainerStyle={g.hasil}
          refreshControl={
            <RefreshControl
              refreshing={memuat}
              onRefresh={muat}
              colors={[W.utama]}
            />
          }
        >
          <HeroSub terang
            judul="Absen Pagi"
            sub={formatTanggal(tanggal)}
          />
          <View style={g.hasilIsi}>
            <View style={g.centang}>
              <Ionicons name="checkmark" size={44} color={W.utama} />
            </View>
            <T accessibilityRole="header" tebal ukuran={22} style={g.tengah}>
              Absen tercatat
            </T>
            <T redup style={g.tengah}>
              Terima kasih, {namaPanggilan(pengguna.nama)}.
            </T>

            <KartuDaftar>
              <BarisDaftar
                judul="Status"
                sub={LABEL_STATUS_GURU[absen.status]}
                kanan={<Ket jenis={absen.dalamRadius === false ? "emas" : "ok"} teks={absen.dalamRadius === false ? "Di luar area" : "Tercatat"} />}
              />
              <BarisDaftar
                judul="Waktu"
                akhir={absen.jarakMeter == null && !absen.keterangan}
                sub={jamDiZona(zona, absen.waktuMasuk).replace(":", ".")}
              />
              {absen.jarakMeter != null && (
                <BarisDaftar
                  judul="Jarak"
                  akhir={!absen.keterangan}
                  sub={jarakTeks(absen.jarakMeter)}
                />
              )}
              {!!absen.keterangan && (
                <BarisDaftar
                  judul="Keterangan"
                  akhir
                  sub={absen.keterangan}
                />
              )}
            </KartuDaftar>

            {absen.adaFoto && (
              <FotoAman
                absenId={absen.id}
                label="Foto absen"
                style={g.fotoHasil}
              />
            )}

            <Tombol
              judul="Kembali ke Beranda"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/");
              }}
            />
          </View>
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Layar penuh segarkan={muat} memuat={memuat}>
        <HeroSub terang
          judul="Absen Pagi"
          sub={formatTanggal(tanggal)}
        />
        {bukti === tanggal ? (
          <Pesan
            jenis="ok"
            teks="Terkirim, menunggu pembaruan status server."
          />
        ) : lokal && !lokal.galat ? (
          <Kartu style={g.kartu}>
            <T accessibilityRole="header" berat={700}>Menunggu dikirim</T>
            <T>Tersimpan di HP dan belum tercatat di server.</T>
            <T redup>{lokal.body.foto ? "Lokasi dan selfie ikut tersimpan. " : ""}Absen akan dikirim dari akun ini saat koneksi tersedia.</T>
            <Tombol jenis="garis" judul="Kembali ke Beranda" onPress={() => router.navigate("/")} />
          </Kartu>
        ) : (
          <>
            {!!offline && (
              <Pesan
                jenis="info"
                teks="Sedang offline. Data akan disimpan di HP."
              />
            )}
            {!!galat && <Pesan jenis="galat" teks={galat} />}
            <Tombol
              judul="Coba lagi"
              jenis="garis"
              onPress={muat}
            />
          </>
        )}
      </Layar>
    </>
  );
}

function FormAbsen({
  tanggal,
  lokal,
  memuat,
  onSelesai,
}: {
  tanggal: string;
  lokal?: ItemAntrean;
  memuat: boolean;
  onSelesai: () => void;
}) {
  const { madrasah, zona, pengguna } = useSaya();
  const { bottom } = useSafeAreaInsets();
  const [lihatGps, setLihatGps] = useState(false);
  const [jamGps, setJamGps] = useState<number | null>(null);
  const [jamFoto, setJamFoto] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusGuru>(
    (lokal?.body.status as StatusGuru) ?? "HADIR",
  );
  const [lokasi, setLokasi] = useState<Lokasi | null>(() => {
    if (typeof lokal?.body.lat !== "number" || typeof lokal.body.lng !== "number") {
      return null;
    }
    return {
      lat: lokal.body.lat,
      lng: lokal.body.lng,
      akurasi: Number(lokal.body.akurasi ?? 0),
    };
  });
  const [foto, setFoto] = useState<string | null>(
    typeof lokal?.body.foto === "string" ? lokal.body.foto : null,
  );
  const [keterangan, setKeterangan] = useState(
    String(lokal?.body.keterangan ?? ""),
  );
  const [mencari, setMencari] = useState(false);
  const [galatLokasi, setGalatLokasi] = useState<string | null>(null);
  const [izinLokasi, setIzinLokasi] = useState<"belum" | "ditolak" | "permanen" | null>(null);
  const [percobaan, setPercobaan] = useState(0);
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{
    jenis: JenisPesan;
    teks: string;
  } | null>(null);
  const pernahMemintaIzin = useRef(false);
  const kunci = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    ImagePicker.getPendingResultAsync()
      .then(async (hasil) => {
        if (
          hasil &&
          "assets" in hasil &&
          !hasil.canceled &&
          hasil.assets?.[0]
        ) {
          setFoto(await siapkanFoto(hasil.assets[0].uri));
          setJamFoto(Date.now());
          setLihatGps(false);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (status !== "HADIR") return;

    let aktif = true;
    let batas: ReturnType<typeof setTimeout> | undefined;

    setMencari(true);
    setGalatLokasi(null);

    async function cariLokasi() {
      try {
        const saatIni = await Location.getForegroundPermissionsAsync();
        if (!saatIni.granted && saatIni.canAskAgain && !pernahMemintaIzin.current) {
          pernahMemintaIzin.current = true;
          const diminta = await Location.requestForegroundPermissionsAsync();
          if (!diminta.granted) {
            if (aktif) {
              setIzinLokasi(diminta.canAskAgain ? "ditolak" : "permanen");
              setMencari(false);
            }
            return;
          }
        } else if (!saatIni.granted) {
          if (aktif) {
            setIzinLokasi(saatIni.canAskAgain ? "ditolak" : "permanen");
            setMencari(false);
          }
          return;
        }

        if (!aktif) return;

        setIzinLokasi(null);
        batas = setTimeout(() => {
          if (!aktif) return;
          setMencari(false);
          setGalatLokasi(
            "Lokasi belum ditemukan. Pastikan GPS aktif lalu coba lagi.",
          );
        }, 20000);

        const posisi = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        if (aktif) {
          setJamGps(posisi.timestamp);
          setLokasi({
            lat: posisi.coords.latitude,
            lng: posisi.coords.longitude,
            akurasi: Math.round(posisi.coords.accuracy ?? 0),
          });
        }
      } catch {
        if (aktif) {
          setGalatLokasi(
            "Lokasi belum didapat. Pastikan GPS aktif lalu coba lagi.",
          );
        }
      } finally {
        clearTimeout(batas);
        if (aktif) setMencari(false);
      }
    }

    void cariLokasi();

    return () => {
      aktif = false;
      clearTimeout(batas);
    };
  }, [status, percobaan]);

  // Kembali dari pengaturan HP: cek ulang izin lokasi tanpa perlu menekan apa pun
  useEffect(() => {
    if (!izinLokasi) return;
    const sub = AppState.addEventListener("change", (keadaan) => {
      if (keadaan === "active") setPercobaan((nilai) => nilai + 1);
    });
    return () => sub.remove();
  }, [izinLokasi]);

  async function ambilFoto() {
    try {
      const izin = await ImagePicker.requestCameraPermissionsAsync();
      if (!izin.granted) {
        setPesan({
          jenis: "galat",
          teks: "Izin kamera ditolak.",
        });
        if (!izin.canAskAgain && Platform.OS !== "web") void Linking.openSettings();
        return;
      }

      const hasil = await ImagePicker.launchCameraAsync({
        mediaTypes: "images",
        cameraType: ImagePicker.CameraType.front,
        quality: 0.7,
      });

      if (!hasil.canceled && hasil.assets[0]) {
        setFoto(await siapkanFoto(hasil.assets[0].uri));
        setJamFoto(Date.now());
        setLihatGps(false);
      }
    } catch {
      setPesan({
        jenis: "galat",
        teks: "Kamera tidak bisa dibuka.",
      });
    }
  }

  async function mintaLokasi() {
    // Dialog izin dicoba dulu; pengaturan HP hanya dibuka bila Android tidak mau bertanya lagi
    if (izinLokasi) {
      const izin = await Location.requestForegroundPermissionsAsync();
      if (!izin.granted) {
        setIzinLokasi(izin.canAskAgain ? "ditolak" : "permanen");
        if (!izin.canAskAgain && izinLokasi === "permanen") await Linking.openSettings();
        return;
      }
    }

    setPercobaan((nilai) => nilai + 1);
  }

  async function kirim() {
    setPesan(null);

    if (status === "HADIR" && !lokasi) {
      setPesan({
        jenis: "galat",
        teks: "Tunggu sampai lokasi ditemukan.",
      });
      return;
    }

    if (status === "HADIR" && !foto) {
      setPesan({
        jenis: "galat",
        teks: "Ambil selfie terlebih dahulu.",
      });
      return;
    }

    if (status !== "HADIR" && !keterangan.trim()) {
      setPesan({
        jenis: "galat",
        teks: "Keterangan wajib diisi.",
      });
      return;
    }

    if (tanggal !== tanggalDiZona(zona)) {
      setPesan({
        jenis: "galat",
        teks: "Tanggal sudah berganti. Muat ulang layar.",
      });
      return;
    }

    if (kunci.current) return;

    kunci.current = true;
    setProses(true);

    try {
      const hadir = status === "HADIR";
      const hasil = await kirimAtauAntre(
        "/api/absen-guru",
        {
          idKlien: idBaru(),
          tanggal,
          status,
          lat: hadir ? lokasi?.lat : null,
          lng: hadir ? lokasi?.lng : null,
          akurasi: hadir ? lokasi?.akurasi : null,
          foto: hadir ? foto : null,
          keterangan: keterangan.trim() || null,
          diisiDiPerangkat: new Date().toISOString(),
        },
        `Absen saya (${tanggal})`,
        lokal?.id,
      );

      if (hasil.status === "terkirim") {
        setPesan({
          jenis: "ok",
          teks: "Absen tercatat.",
        });
        onSelesai();
      } else if (hasil.status === "diantre") {
        setPesan({
          jenis: "antre",
          teks: "Tersimpan di HP, menunggu dikirim.",
        });
      } else {
        setPesan({
          jenis: "galat",
          teks: hasil.pesan,
        });
      }
    } catch {
      setPesan({
        jenis: "galat",
        teks: "Gagal menyimpan di HP. Coba lagi.",
      });
    } finally {
      kunci.current = false;
      setProses(false);
    }
  }

  const jarak =
    lokasi &&
    madrasah.lat != null &&
    madrasah.lng != null
      ? jarakMeter(lokasi.lat, lokasi.lng, madrasah.lat, madrasah.lng)
      : null;

  const diLuar = jarak != null && jarak > madrasah.radiusMeter + Math.min(lokasi?.akurasi ?? 0, 100);
  const statusLokasi: StatusLokasi = mencari
    ? "mencari"
    : galatLokasi
      ? "galat"
      : izinLokasi
        ? "izin"
        : diLuar
          ? "luar"
          : lokasi
            ? "siap"
            : "mencari";

  const teksStatusLokasi =
    statusLokasi === "mencari"
      ? "Mencari lokasi…"
      : statusLokasi === "galat"
        ? "Lokasi belum ditemukan"
        : statusLokasi === "izin"
          ? "Lokasi belum diizinkan"
          : jarak === null
            ? "Koordinat didapat"
            : diLuar
            ? "Di luar radius madrasah"
            : "Dalam radius madrasah";

  const teksBantuanLokasi =
    statusLokasi === "mencari"
      ? "Tunggu sebentar."
      : statusLokasi === "galat"
        ? galatLokasi ?? "Coba cari lokasi lagi."
        : statusLokasi === "izin"
          ? izinLokasi === "permanen"
            ? "Aktifkan izin lokasi untuk aplikasi ini di pengaturan HP."
            : "Dibutuhkan untuk memastikan Anda di madrasah."
          : jarak != null
            ? `${jarakTeks(jarak)} dari titik pusat`
            : "Titik madrasah belum diatur.";

  const judulKeterangan =
    status === "IZIN"
      ? "Izin hari ini"
      : status === "SAKIT"
        ? "Sakit hari ini"
        : status === "CUTI"
          ? "Cuti hari ini"
          : "Dinas luar hari ini";

  const zonaSingkat = zona === "Asia/Makassar" ? "WITA" : zona === "Asia/Jayapura" ? "WIT" : "WIB";
  const waktu = (timestamp: number) => `${jamTitik(jamDiZona(zona, new Date(timestamp)))} ${zonaSingkat}`;
  const sedangTinjau = status === "HADIR" && !!foto && !lihatGps;
  const siapKirim = !!lokasi && !mencari;
  const perbarui = statusLokasi === "izin"
    ? izinLokasi === "permanen" ? "Buka pengaturan" : "Izinkan lokasi"
    : lokasi ? "Perbarui lokasi" : "Coba lagi";

  useFocusEffect(useCallback(() => {
    if (!sedangTinjau) return;
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!proses) setLihatGps(true);
      return true;
    });
    return () => langganan.remove();
  }, [proses, sedangTinjau]));

  return (
    <KeyboardAvoidingView style={g.form} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="dark" />
      <Layar penuh segarkan={onSelesai} memuat={memuat}>
        <HeroSub terang
          judul={sedangTinjau ? "Tinjau Bukti Hadir" : "Absen Pagi"}
          sub={sedangTinjau ? undefined : `${formatTanggal(tanggal)} · ${zonaSingkat}`}
          onKembali={sedangTinjau ? () => { if (!proses) setLihatGps(true); } : undefined}
        />
        {!sedangTinjau && <View accessibilityRole="tablist" style={g.tab}>
          {([
            ["HADIR", "Hadir"], ["IZIN", "Izin"], ["SAKIT", "Sakit"], ["DINAS", "Dinas"], ["CUTI", "Cuti"],
          ] as const).map(([nilai, label]) => <Pressable key={nilai} accessibilityRole="tab" accessibilityLabel={label}
            accessibilityState={{ selected: nilai === status, disabled: proses }} disabled={proses}
            onPress={() => { setPesan(null); setStatus(nilai); }} style={[g.pilihan, nilai === status && g.pilihanAktif]}>
            <T tebal={nilai === status} ukuran={13} style={{ color: nilai === status ? W.utamaTua : W.redup }}>{label}</T>
          </Pressable>)}
        </View>}
        {!!lokal?.galat && <Pesan jenis="galat" teks={`Perlu diperbaiki. ${lokal.galat}`} />}

        {sedangTinjau && foto ? <>
          <Image accessibilityLabel="Pratinjau selfie" source={{ uri: foto }} style={g.foto} />
          <View>
            <View style={g.detail}>
              <T>Status</T>
              <Ket jenis={siapKirim ? "ok" : "emas"} teks={siapKirim ? "Siap dikirim" : teksStatusLokasi} />
            </View>
            <View style={g.detail}>
              <T>Waktu</T>
              <T tebal>{jamFoto != null ? waktu(jamFoto) : "—"}</T>
            </View>
            <View style={g.detail}>
              <T>Jarak</T>
              <T tebal>{jarak == null ? "—" : `${jarakTeks(jarak)} (${diLuar ? "Di luar radius" : "Dalam radius"})`}</T>
            </View>
          </View>
          <T redup ukuran={13}>Di luar radius ditandai atau ditolak sesuai aturan admin.</T>
        </> : status === "HADIR" ? (
          <>
            <Kartu style={g.gps}>
              <Ionicons name="location-outline" size={32} color={diLuar ? W.kuning : W.redup} />
              <T accessibilityRole="header" berat={700} ukuran={18} style={g.tengah}>{teksStatusLokasi}</T>
              <T style={g.tengah}>{teksBantuanLokasi}</T>
              {lokasi && (statusLokasi === "siap" || statusLokasi === "luar") && <T redup ukuran={13} style={g.tengah}>
                {lokasi.akurasi > 0 ? `Akurasi GPS ±${lokasi.akurasi} m` : "GPS tersedia"}{jamGps != null ? ` · ${waktu(jamGps)}` : ""}
              </T>}
            </Kartu>
            {diLuar && <Pesan jenis="antre" teks="Di luar radius ditandai atau ditolak sesuai aturan admin." />}
          </>
        ) : (
          <>
            <Kartu style={g.kartu}>
              <T
                accessibilityRole="header"
                tebal
                ukuran={19}
              >
                {judulKeterangan}
              </T>
              <Masukan
                label="Keterangan (wajib)"
                value={keterangan}
                onChangeText={setKeterangan}
                multiline
                placeholder={
                  status === "DINAS"
                    ? "Contoh: rapat KKM"
                    : status === "SAKIT"
                      ? "Contoh: demam"
                      : status === "CUTI"
                        ? "Contoh: cuti melahirkan"
                        : "Contoh: keperluan keluarga"
                }
              />
            </Kartu>

          </>
        )}

        {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
      </Layar>
      <View style={[g.footer, { paddingBottom: bottom + 10 }]}>
        {sedangTinjau ? <View style={g.aksiReview}>
          <View style={g.setengah}><Tombol jenis="garis" judul="Foto Ulang" onPress={ambilFoto} nonaktif={proses} /></View>
          <View style={g.setengah}><Tombol judul="Kirim Absen" onPress={kirim} memuat={proses} nonaktif={!siapKirim} /></View>
        </View> : status !== "HADIR"
          ? <Tombol judul={`Kirim Status ${LABEL_STATUS_GURU[status]}`} onPress={kirim} memuat={proses} nonaktif={!keterangan.trim()} />
          : !lokasi && !mencari
            ? <Tombol judul={perbarui} ikon={<Ionicons name="location-outline" size={20} color={W.putih} />} onPress={mintaLokasi} />
            : <View style={{ gap: 4 }}>
              <Tombol judul={foto ? "Tinjau Bukti Hadir" : "Ambil Foto Selfie"} ikon={<Ionicons name="camera-outline" size={20} color={W.putih} />}
                onPress={foto ? () => setLihatGps(false) : ambilFoto} nonaktif={!siapKirim || proses} />
              {!mencari && <Tombol jenis="teks" judul={perbarui} onPress={mintaLokasi} />}
            </View>}
      </View>
    </KeyboardAvoidingView>
  );
}

const g = StyleSheet.create({
  hasil: {
    flexGrow: 1,
    padding: 16,
  },
  hasilIsi: {
    gap: 14,
    paddingTop: 34,
  },
  centang: {
    width: 84,
    minHeight: 84,
    borderRadius: 42,
    alignSelf: "center",
    backgroundColor: W.utamaLatar,
    alignItems: "center",
    justifyContent: "center",
  },
  tengah: {
    textAlign: "center",
  },
  form: { flex: 1, backgroundColor: W.latar },
  foto: { width: "100%", aspectRatio: 1, borderRadius: 12, backgroundColor: W.garis },
  kartu: { gap: 14 },
  gps: { alignItems: "center", paddingVertical: 23, gap: 8 },
  tab: { flexDirection: "row", borderBottomWidth: 1, borderColor: W.garis },
  pilihan: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderColor: "transparent" },
  pilihanAktif: { borderColor: W.utama },
  detail: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 48, borderBottomWidth: 1, borderColor: W.garis },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderColor: W.garis, backgroundColor: W.latar },
  aksiReview: { flexDirection: "row", gap: 12 },
  setengah: { flex: 1 },
  fotoHasil: {
    width: 140,
    height: 180,
    borderRadius: 12,
    alignSelf: "center",
    marginTop: 4,
  },
});
