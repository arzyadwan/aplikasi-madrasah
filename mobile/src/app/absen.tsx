import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { FotoAman } from "@/components/foto-aman";
import { Daftar, JudulBagian, Kaki, Kepala, LayarBuku, Lis, Ruang, TANDA } from "@/components/buku";
import Svg, { Ellipse, Path } from "react-native-svg";
import { kabarkan } from "@/lib/kabar";
import { idBaru, kirimAtauAntre, useAntrean, useBuktiAbsen, type ItemAntrean } from "@/lib/antrean";
import { useHariIni } from "@/lib/hari-ini";
import { useSegarkan } from "@/lib/muat";
import { useSaya, useSesi } from "@/lib/sesi";
import { LABEL_STATUS_GURU, type StatusGuru } from "@/lib/tipe";
import { formatTanggal, jamDiZona, jamTitik, jarakMeter, tanggalDiZona } from "@/lib/waktu";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Image, Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { Masukan, Memuat, Pesan, T, Tombol, W, type JenisPesan } from "@/components/ui";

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

const HALANGAN = {
  SAKIT: ["Sakit", "demam sejak semalam"],
  IZIN: ["Izin", "urusan keluarga"],
  DINAS: ["Dinas luar", "rapat di Unaaha"],
  CUTI: ["Cuti", "cuti melahirkan"],
} as const;

function tanggalSingkat(tanggal: string) {
  return formatTanggal(tanggal).replace(/ \d{4}$/, "");
}

function kembaliBeranda() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

export default function AbsenSaya() {
  const { madrasah, zona } = useSaya();
  const { perbaruiSaya } = useSesi();
  const { data, memuat, offline, galat, muat } = useHariIni();
  const { antreanId, status } = useLocalSearchParams<{ antreanId?: string; status?: string }>();
  const antrean = useAntrean();
  const bukti = useBuktiAbsen();
  const tanggal = tanggalDiZona(zona);

  useSegarkan(muat);
  // Titik dan aturan jarak bisa diubah operator sewaktu-waktu
  useEffect(() => { perbaruiSaya().catch(() => {}); }, [perbaruiSaya]);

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
        halangan={status && status in HALANGAN ? status as keyof typeof HALANGAN : undefined}
        tanggal={tanggal}
        memuat={memuat}
        onSelesai={muat}
      />
    );
  }

  const fotoLokal = typeof lokal?.body.foto === "string" ? lokal.body.foto : null;
  const alasanLokal = typeof lokal?.body.keterangan === "string" ? lokal.body.keterangan : null;
  const jarakLokal = lokal?.body.status === "HADIR" &&
    typeof lokal.body.lat === "number" && typeof lokal.body.lng === "number" &&
    madrasah.lat != null && madrasah.lng != null
    ? jarakMeter(lokal.body.lat, lokal.body.lng, madrasah.lat, madrasah.lng) : null;
  const lokalDiLuar = jarakLokal != null &&
    jarakLokal > madrasah.radiusMeter + Math.min(Number(lokal?.body.akurasi ?? 0), 100);

  return (
    <LayarBuku kepala={<Kepala judul="Absen datang" sub={tanggalSingkat(tanggal)} />} segarkan={muat} memuat={memuat}>
      {absen && tercatat ? <>
        <Daftar>
          <Lis ikon="time-outline" judul={`Tercatat pukul ${jamTitik(jamDiZona(zona, absen.waktuMasuk))}`}
            tambahan={absen.status === "HADIR" ? undefined : HALANGAN[absen.status]?.[0] ?? LABEL_STATUS_GURU[absen.status]}
            tanda={[absen.dalamRadius === false && { teks: "Di luar madrasah", nada: "perhatian", ikon: "location" }]} />
          {absen.jarakMeter != null && <Lis judul="Jarak dari madrasah" tambahan={jarakTeks(absen.jarakMeter)} />}
          {!!absen.keterangan && <Lis judul="Keterangan" tambahan={absen.keterangan} />}
        </Daftar>
        {absen.adaFoto && <FotoAman absenId={absen.id} label="Foto absen" style={g.fotoHasil} />}
      </> : bukti === tanggal ? (
        <Daftar><Lis judul="Absen terkirim" tanda={[TANDA.kirim]} /></Daftar>
      ) : lokal && !lokal.galat ? <>
        <Daftar>
          <Lis judul={`Disimpan pukul ${jamTitik(jamDiZona(zona, lokal.dibuat))}`}
            tanda={[TANDA.tunggu, lokalDiLuar && { teks: "Di luar madrasah", nada: "perhatian", ikon: "location" }]} />
          {jarakLokal != null && <Lis judul="Jarak dari madrasah" tambahan={jarakTeks(jarakLokal)} />}
          {!!alasanLokal && <Lis judul="Keterangan" tambahan={alasanLokal} />}
        </Daftar>
        <Ruang><T>Absen tersimpan di HP dan terkirim sendiri saat ada sinyal.</T></Ruang>
        {fotoLokal && <Image accessibilityLabel="Foto absen" source={{ uri: fotoLokal }} style={g.fotoHasil} />}
      </> : (
        <Ruang>
          {!!offline && <Pesan jenis="info" teks="Belum ada sinyal. Data akan disimpan di HP." />}
          {!!galat && <Pesan jenis="galat" teks={galat} />}
          <Tombol judul="Coba lagi" jenis="garis" onPress={muat} />
        </Ruang>
      )}
      {(tercatat || bukti === tanggal || (lokal && !lokal.galat)) && (
        <Ruang><Tombol jenis="garis" judul="Kembali ke beranda" onPress={kembaliBeranda} /></Ruang>
      )}
    </LayarBuku>
  );
}

function FormAbsen({
  tanggal,
  lokal,
  halangan,
  memuat,
  onSelesai,
}: {
  tanggal: string;
  lokal?: ItemAntrean;
  /** Dibuka langsung dari "Saya tidak bisa masuk hari ini" */
  halangan?: keyof typeof HALANGAN;
  memuat: boolean;
  onSelesai: () => void;
}) {
  const { madrasah, zona } = useSaya();
  const [jamFoto, setJamFoto] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusGuru>(
    (lokal?.body.status as StatusGuru) ?? halangan ?? "HADIR",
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
          setGalatLokasi(null);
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

    if (status === "HADIR" && (alasanKirim || !lokasi)) {
      setPesan({
        jenis: "galat",
        teks: alasanKirim ?? "Tunggu sampai lokasi ditemukan.",
      });
      return;
    }

    if (status === "HADIR" && !foto) {
      setPesan({
        jenis: "galat",
        teks: "Ambil foto dulu.",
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

      if (hasil.status === "terkirim" || hasil.status === "diantre") {
        const judul = hadir ? "Absen datang" : "Keterangan";
        kabarkan(hasil.status === "terkirim" ? `${judul} terkirim` : `${judul} tersimpan, terkirim sendiri nanti`);
        onSelesai();
        kembaliBeranda();
      } else {
        setPesan({ jenis: "galat", teks: hasil.pesan });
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
  const statusLokasi: StatusLokasi = mencari ? "mencari"
    : izinLokasi ? "izin" : galatLokasi ? "galat" : diLuar ? "luar" : lokasi ? "siap" : "mencari";
  const tolakLuar = diLuar && madrasah.tolakLuarRadius === true;
  const teksLuar = tolakLuar
    ? "Absen dari luar madrasah akan ditolak. Mendekatlah, lalu perbarui lokasi."
    : madrasah.tolakLuarRadius === false
      ? "Absen tetap terkirim, tetapi diberi tanda untuk kepala madrasah."
      : "Absen bisa ditolak atau diberi tanda untuk kepala madrasah.";

  const [judulLokasi, bantuanLokasi] = {
    mencari: ["Mencari lokasi", "Tunggu sebentar."],
    izin: ["Lokasi belum diizinkan", izinLokasi === "permanen"
      ? "Aktifkan izin lokasi di pengaturan HP." : "Izinkan agar lokasi Anda bisa ditemukan."],
    galat: ["Lokasi belum ditemukan", galatLokasi ?? "Pastikan GPS aktif, lalu coba lagi."],
    luar: [`Anda ${jarak != null ? jarakTeks(jarak) : ""} dari madrasah`, teksLuar],
    siap: [jarak == null ? "Lokasi sudah ditemukan" : "Anda di madrasah",
      jarak == null ? "Titik madrasah belum diatur." : "Lokasi sudah ditemukan"],
  }[statusLokasi];
  const aksiLokasi = statusLokasi === "izin"
    ? izinLokasi === "permanen" ? "Buka pengaturan HP" : "Izinkan lokasi"
    : statusLokasi === "galat" ? "Cari lagi" : "Perbarui lokasi";
  const alasanKirim = statusLokasi === "mencari" ? "Tunggu sampai lokasi ditemukan."
    : statusLokasi === "izin" ? "Izinkan lokasi untuk mengirim absen."
    : statusLokasi === "galat" ? "Cari lokasi lagi untuk mengirim absen."
    : tolakLuar ? "Mendekatlah ke madrasah, lalu perbarui lokasi." : null;

  const kembaliHadir = useCallback(() => {
    if (kunci.current) return;
    if (halangan) return kembaliBeranda();
    setPesan(null);
    setStatus("HADIR");
  }, [halangan]);

  useFocusEffect(useCallback(() => {
    if (status === "HADIR") return;
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => {
      kembaliHadir();
      return true;
    });
    return () => langganan.remove();
  }, [kembaliHadir, status]));

  const penolakan = <>
    {!!lokal?.galat && <Pesan jenis="galat" teks={`Perlu diperbaiki. ${lokal.galat}`} />}
    {pesan && <Pesan jenis={pesan.jenis} teks={pesan.teks} />}
  </>;
  const sub = tanggalSingkat(tanggal);
  if (status !== "HADIR") {
    const [judul, contoh] = HALANGAN[status];
    return (
      <LayarBuku kepala={<Kepala judul={judul} sub={sub} onKembali={kembaliHadir} />}
        segarkan={onSelesai} memuat={memuat}
        kaki={<Kaki tombol={{ judul: "Kirim keterangan", onPress: kirim, memuat: proses, nonaktif: !keterangan.trim() }} />}>
        <Ruang style={g.form}>
          {penolakan}
          <Masukan label="Keterangan" value={keterangan} onChangeText={setKeterangan} multiline
            editable={!proses} style={g.keterangan} placeholder={`Contoh: ${contoh}`} />
          <T redup ukuran={14.5}>Kelas Anda hari ini akan masuk daftar yang perlu digantikan.</T>
        </Ruang>
      </LayarBuku>
    );
  }

  const warnaLokasi = statusLokasi === "luar" ? W.kuning : statusLokasi === "siap" ? W.utamaTua : W.redup;
  const waktuFoto = jamFoto != null ? jamTitik(jamDiZona(zona, new Date(jamFoto))) : null;

  return (
    <LayarBuku kepala={<Kepala judul="Absen datang" sub={sub} />} segarkan={onSelesai} memuat={memuat}>
      <View style={[g.lokasi, { backgroundColor: statusLokasi === "luar" ? W.kuningMuda : statusLokasi === "siap" ? W.utamaMuda : "#EEF2F0" }]}>
        <Ionicons name="location" size={26} color={warnaLokasi} />
        <View style={g.setengah}>
          <T tebal ukuran={16.5} style={{ color: warnaLokasi }}>{judulLokasi}</T>
          <T ukuran={14.5} style={{ color: warnaLokasi }}>{bantuanLokasi}</T>
          {statusLokasi !== "mencari" && (
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: proses }} disabled={proses}
              onPress={mintaLokasi} style={g.aksiLokasi}>
              <T tebal ukuran={14.5} style={{ color: warnaLokasi }}>{aksiLokasi}</T>
            </Pressable>
          )}
        </View>
      </View>
      {(lokal?.galat || pesan) && <Ruang>{penolakan}</Ruang>}
      <View style={g.bidik}>
        {foto ? <>
          <Image accessibilityLabel="Foto absen" source={{ uri: foto }} style={g.fotoBidik} />
          <View style={g.capFoto}>
            <Ionicons name="checkmark-circle" size={20} color={W.utamaTua} />
            <T tebal ukuran={14.5} style={{ color: W.utamaTua }}>{waktuFoto ? `Foto pukul ${waktuFoto}` : "Foto tersimpan"}</T>
          </View>
        </> : (
          <Svg width={256 * 0.88 * 200 / 240} height="88%" viewBox="0 0 200 240">
            <Ellipse cx={100} cy={96} rx={46} ry={58} fill="#B3C1BB" />
            <Path d="M14 240c4-56 40-76 86-76s82 20 86 76z" fill="#B3C1BB" />
          </Svg>
        )}
      </View>
      <View style={g.dua}>
        {foto ? <>
          <View style={g.setengah}><Tombol jenis="garis" judul="Foto ulang" onPress={ambilFoto} nonaktif={proses} /></View>
          <View style={g.setengah}><Tombol judul="Kirim absen" onPress={kirim} memuat={proses} nonaktif={!!alasanKirim} /></View>
        </> : (
          <View style={g.setengah}><Tombol judul="Ambil foto" onPress={ambilFoto} nonaktif={proses}
            ikon={<Ionicons name="camera" size={23} color={W.putih} />} /></View>
        )}
      </View>
      {foto && alasanKirim && <Ruang><T redup ukuran={14.5}>{alasanKirim}</T></Ruang>}
      <JudulBagian>Tidak masuk hari ini?</JudulBagian>
      <View style={g.empat}>
        {([["SAKIT", "IZIN"], ["DINAS", "CUTI"]] as const).map((baris) => (
          <View key={baris[0]} style={g.baris}>
            {baris.map((nilai) => (
              <Pressable key={nilai} accessibilityRole="button" accessibilityState={{ disabled: proses }} disabled={proses}
                onPress={() => { setPesan(null); setStatus(nilai); }}
                style={({ pressed }) => [g.pilihan, (pressed || proses) && { opacity: 0.6 }]}>
                <T tebal>{HALANGAN[nilai][0]}</T>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </LayarBuku>
  );
}

const g = StyleSheet.create({
  lokasi: { marginTop: 14, marginHorizontal: 16, paddingVertical: 13, paddingHorizontal: 15, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  aksiLokasi: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
  bidik: { height: 256, marginTop: 12, marginHorizontal: 16, borderRadius: 18, backgroundColor: "#DBE3E0", alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
  fotoBidik: { width: "100%", height: "100%" },
  capFoto: { position: "absolute", left: 12, bottom: 12, flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, backgroundColor: W.putih },
  dua: { flexDirection: "row", gap: 10, paddingTop: 14, paddingHorizontal: 16 },
  setengah: { flex: 1 },
  empat: { gap: 8, paddingTop: 2, paddingHorizontal: 16 },
  baris: { flexDirection: "row", gap: 8 },
  pilihan: { flex: 1, minHeight: 50, borderWidth: 1.5, borderColor: "#B7C4BE", borderRadius: 13, alignItems: "center", justifyContent: "center" },
  form: { paddingTop: 18, gap: 14 },
  keterangan: { minHeight: 100, borderRadius: 12 },
  fotoHasil: { width: 140, height: 180, borderRadius: 12, alignSelf: "center", marginTop: 14 },
});
