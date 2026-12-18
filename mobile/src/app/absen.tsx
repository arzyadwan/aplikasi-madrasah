import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { FotoAman } from "@/components/foto-aman";
import { HeroSub, KartuDaftar, BarisDaftar, LatarStatus } from "@/components/v2";
import { Ket } from "@/components/jam";
import { idBaru, kirimAtauAntre, useAntrean, useBuktiAbsen, type ItemAntrean } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { namaPanggilan } from "@/lib/nama";
import { useSegarkan } from "@/lib/muat";
import { useSaya } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type StatusGuru } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jarakMeter, tanggalDiZona } from "@/lib/waktu";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Image, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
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

function sapaan() {
  const jam = new Date().getHours();
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  return "Selamat sore";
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
        <LatarStatus />
        <ScrollView
          style={{ flex: 1, backgroundColor: W.putih }}
          contentContainerStyle={g.hasil}
          refreshControl={
            <RefreshControl
              refreshing={memuat}
              onRefresh={muat}
              colors={[W.utama]}
            />
          }
        >
          <HeroSub
            judul="Absen pagi"
            sub={formatTanggal(tanggal)}
          />
          <View style={g.hasilIsi}>
            <View style={g.centang}>
              <Ionicons name="checkmark" size={44} color={W.emas} />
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
                kanan={<Ket jenis="ok" teks="Tercatat" />}
              />
              <BarisDaftar
                judul="Waktu"
                sub={jamDiZona(zona, absen.waktuMasuk).replace(":", ".")}
              />
              {absen.jarakMeter != null && (
                <BarisDaftar
                  judul="Jarak"
                  sub={jarakTeks(absen.jarakMeter)}
                />
              )}
              {!!absen.keterangan && (
                <BarisDaftar
                  judul="Keterangan"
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
              judul="Ke Hari ini"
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
      <LatarStatus />
      <Layar segarkan={muat} memuat={memuat}>
        <HeroSub
          judul="Absen pagi"
          sub={formatTanggal(tanggal)}
        />
        {bukti === tanggal ? (
          <Pesan
            jenis="ok"
            teks="Terkirim, menunggu pembaruan status server."
          />
        ) : lokal && !lokal.galat ? (
          <Pesan
            jenis="antre"
            teks="Tersimpan di HP, menunggu dikirim."
          />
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
        if (Platform.OS !== "web") void Linking.openSettings();
        return;
      }

      const hasil = await ImagePicker.launchCameraAsync({
        mediaTypes: "images",
        cameraType: ImagePicker.CameraType.front,
        quality: 0.7,
      });

      if (!hasil.canceled && hasil.assets[0]) {
        setFoto(await siapkanFoto(hasil.assets[0].uri));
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

    if (status === "HADIR" && diLuar) {
      setPesan({ jenis: "galat", teks: "Perbarui lokasi saat Anda berada di area madrasah." });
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
            ? "Anda di luar area madrasah"
            : "Anda di area madrasah";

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
            ? `${jarakTeks(jarak)} dari titik absen`
            : "Titik madrasah belum diatur.";

  const judulKeterangan =
    status === "IZIN"
      ? "Izin hari ini"
      : status === "SAKIT"
        ? "Sakit hari ini"
        : status === "CUTI"
          ? "Cuti hari ini"
          : "Dinas luar hari ini";

  return (
    <>
      <LatarStatus />
      <Layar segarkan={onSelesai} memuat={memuat}>
        <HeroSub
          judul={`${sapaan()}, ${namaPanggilan(pengguna.nama)}`}
          sub={formatTanggal(tanggal).replace(/ \d{4}$/, "")}
        >
          {status === "HADIR" && <View style={{ height: 76 }} />}
        </HeroSub>

        {status === "HADIR" && (
          <View style={g.fotoWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={foto ? "Lihat atau ulangi selfie" : "Buka kamera untuk mengambil selfie"}
              onPress={ambilFoto}
              style={g.fotoOval}
            >
              {foto ? (
                <Image source={{ uri: foto }} style={g.foto} />
              ) : (
                <Ionicons name="person-outline" size={64} color={W.utama} />
              )}
              <View style={g.fotoKamera}>
                <Ionicons name="camera" size={20} color={W.utamaTua} />
              </View>
            </Pressable>
          </View>
        )}

        {!!lokal?.galat && (
          <Pesan
            jenis="galat"
            teks={`Perlu diperbaiki. ${lokal.galat}`}
          />
        )}

        {status === "HADIR" ? (
          <>
            <Kartu style={g.kartu}>
              <View style={g.barisLokasi}>
                <View style={g.ikonLokasi}>
                  <Ionicons name="location" size={22} color={W.utama} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <T tebal ukuran={15}>
                    {teksStatusLokasi}
                  </T>
                  <T redup ukuran={13}>
                    {teksBantuanLokasi}
                  </T>
                </View>
                {statusLokasi === "siap" && jarak !== null && (
                  <Ket jenis="ok" teks="Siap" />
                )}
                {statusLokasi === "luar" && (
                  <Ket jenis="emas" teks="Di luar" />
                )}
              </View>

              {(statusLokasi === "galat" || statusLokasi === "izin" || statusLokasi === "luar") && (
                <Tombol
                  jenis="garis"
                  judul={statusLokasi === "izin" && izinLokasi === "permanen" ? "Buka pengaturan" : statusLokasi === "izin" ? "Izinkan lokasi" : statusLokasi === "luar" ? "Perbarui lokasi" : "Coba lagi"}
                  onPress={mintaLokasi}
                  memuat={mencari}
                />
              )}
            </Kartu>

            {!foto && (
              <T style={g.tengah} redup ukuran={13}>
                Foto bisa dilihat dulu sebelum dikirim.
              </T>
            )}

            <Tombol
              judul={foto ? "Kirim absen" : "Ambil selfie"}
              ikon={<Ionicons name={foto ? "send-outline" : "camera-outline"} size={20} color={W.putih} />}
              onPress={foto ? kirim : ambilFoto}
              memuat={proses}
              nonaktif={!!foto && (!lokasi || mencari || diLuar)}
            />

            {foto && (!lokasi || mencari) && (
              <T style={g.tengah} redup ukuran={13}>
                {!lokasi
                  ? "Tombol aktif setelah lokasi ditemukan."
                  : "Tunggu sampai pencarian lokasi selesai."}
              </T>
            )}

            {foto && (
              <Tombol
                jenis="teks"
                judul="Ulangi foto"
                onPress={ambilFoto}
              />
            )}

            <View style={g.tidakMasuk}>
              <T tebal ukuran={15} style={g.tengah}>
                Tidak masuk hari ini?
              </T>
              <View style={g.opsiTidakMasuk}>
                {(["IZIN", "SAKIT", "DINAS", "CUTI"] as StatusGuru[]).map((nilai) => (
                  <Tombol
                    key={nilai}
                    jenis="garis"
                    judul={LABEL_STATUS_GURU[nilai]}
                    onPress={() => {
                      setPesan(null);
                      setStatus(nilai);
                    }}
                  />
                ))}
              </View>
            </View>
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
                label="Keterangan"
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

            <Tombol
              judul={
                status === "IZIN"
                  ? "Kirim izin"
                  : status === "SAKIT"
                    ? "Kirim sakit"
                    : status === "CUTI"
                      ? "Kirim cuti"
                      : "Kirim dinas luar"
              }
              onPress={kirim}
              memuat={proses}
              nonaktif={!keterangan.trim()}
            />

            <Tombol
              jenis="teks"
              judul="Saya hadir"
              onPress={() => {
                setStatus("HADIR");
                setPesan(null);
              }}
            />
          </>
        )}

        {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
      </Layar>
    </>
  );
}

const g = StyleSheet.create({
  hasil: {
    flexGrow: 1,
    backgroundColor: W.putih,
  },
  hasilIsi: {
    flex: 1,
    alignItems: "center",
    gap: 14,
    padding: 24,
    paddingTop: 34,
  },
  centang: {
    width: 84,
    minHeight: 84,
    borderRadius: 26,
    backgroundColor: W.utamaLatar,
    alignItems: "center",
    justifyContent: "center",
  },
  tengah: {
    textAlign: "center",
  },
  fotoWrap: {
    alignItems: "center",
    marginTop: -108,
    marginBottom: 4,
  },
  fotoOval: {
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 6,
    borderColor: W.putih,
    backgroundColor: W.utamaLatar,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  foto: {
    width: "100%",
    height: "100%",
    borderRadius: 89,
  },
  fotoKamera: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: W.emas,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: W.putih,
  },
  kartu: {
    gap: 14,
  },
  barisLokasi: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  ikonLokasi: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: W.utamaLatar,
    alignItems: "center",
    justifyContent: "center",
  },
  tidakMasuk: {
    gap: 10,
    marginTop: 8,
  },
  opsiTidakMasuk: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  fotoHasil: {
    width: 140,
    height: 180,
    borderRadius: 22,
    marginTop: 4,
  },
});
