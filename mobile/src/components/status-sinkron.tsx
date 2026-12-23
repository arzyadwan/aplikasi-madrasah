import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import NetInfo from "@react-native-community/netinfo";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, BackHandler, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hapusDariAntrean, isiAntrean, sinkronkan, useAntrean, useTerkirim } from "@/lib/antrean";

import { router, useFocusEffect } from "expo-router";
import { Judul, Kartu, Pesan, T, Tombol, W } from "./ui";
import { useSesi } from "@/lib/sesi";
import { tanggalDiZona } from "@/lib/waktu";

function useStatusAntrean(otomatis: boolean) {
  const antrean = useAntrean();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const coba = () => { if (isiAntrean().some((x) => !x.galat)) void sinkronkan().catch(() => Alert.alert("Gagal membaca atau menyimpan antrean di HP.")); };
    const hentiNet = NetInfo.addEventListener((s) => {
      const ada = s.isConnected !== false && s.isInternetReachable !== false;
      setOnline(ada);
      if (ada && otomatis) coba();
    });
    if (!otomatis) return hentiNet;
    const hentiApp = AppState.addEventListener("change", (st) => { if (st === "active") coba(); });
    const t = setInterval(coba, 60000);
    return () => { hentiNet(); hentiApp.remove(); clearInterval(t); };
  }, [otomatis]);

  const gagal = antrean.filter(x => x.galat).length;
  const tunggu = antrean.length - gagal;
  const teks = [online ? "" : "Offline", tunggu ? `${tunggu} menunggu` : "", gagal ? `${gagal} perlu diperbaiki` : ""].filter(Boolean).join(", ") || "Tidak ada antrean";
  return { antrean, online, gagal, tunggu, teks };
}

/** Penanda antrean dan sinkronisasi otomatis untuk header. */
export function StatusSinkron({ kartu = false, terang = false }: { kartu?: boolean; terang?: boolean } = {}) {
  const { antrean, online, gagal, teks } = useStatusAntrean(!kartu);
  if (!kartu && online && !antrean.length) return null;
  const buka = () => router.navigate("/antrean");

  return <>
    {kartu ? <Pressable accessibilityRole="button" accessibilityLabel="Lihat antrean" accessibilityHint={teks} onPress={buka}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, backgroundColor: !online || antrean.length ? W.kuningMuda : W.utamaLatar }}>
      <Ionicons name={!online ? "cloud-offline-outline" : antrean.length ? "cloud-upload-outline" : "cloud-done-outline"} size={22} color={!online || antrean.length ? W.kuning : W.utamaTua} />
      <T ukuran={13} style={{ flex: 1 }}>{teks}</T>
      <T tebal ukuran={13} style={{ color: !online || antrean.length ? W.kuning : W.utamaTua }}>Cek</T>
    </Pressable> : <Pressable accessibilityRole="button" onPress={buka} accessibilityLabel={`Antrean pengiriman. ${teks}`} style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center", flexDirection: "row" }}>
      <Ionicons name={gagal ? "alert-circle-outline" : !online ? "cloud-offline-outline" : antrean.length ? "cloud-upload-outline" : "checkmark-circle-outline"} size={22} color={terang ? W.utamaTua : W.putih} />
      {antrean.length > 0 && <Text maxFontSizeMultiplier={1.2} style={{ color: terang ? W.utamaTua : W.putih }}>{antrean.length}</Text>}
    </Pressable>}
  </>;
}

export function AntreanLokal() {
  const insets = useSafeAreaInsets();
  const { antrean, online, tunggu, teks } = useStatusAntrean(false);
  const terakhir = useTerkirim();
  const zona = useSesi().saya?.zona;
  const [rincian, setRincian] = useState("");
  const [pilihan, setPilihan] = useState("");
  const [mengirim, setMengirim] = useState(false);
  const terpilih = antrean.find(x => x.id === pilihan && x.galat);

  const tutupDetail = useCallback(() => {
    setPilihan("");
    setRincian("");
  }, []);

  useFocusEffect(useCallback(() => {
    return tutupDetail;
  }, [tutupDetail]));

  useFocusEffect(useCallback(() => {
    if (!terpilih) return;
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => {
      tutupDetail();
      return true;
    });
    return () => langganan.remove();
  }, [terpilih, tutupDetail]));

  function tutup() {
    if (terpilih) tutupDetail();
    else if (router.canGoBack()) router.back();
    else router.navigate("/");
  }

  async function kirimSekarang() {
    setMengirim(true);
    try {
      await sinkronkan();
    } catch {
      Alert.alert("Gagal menyimpan antrean.");
    } finally {
      setMengirim(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: W.latar, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: W.garis, paddingHorizontal: 12, paddingVertical: 5 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={tutup} style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="arrow-back" size={22} color={W.teks} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T accessibilityRole="header" tebal ukuran={19}>Antrean Lokal</T>
          <T redup ukuran={12}>Data terikat pada akun aktif</T>
        </View>
      </View>
      {antrean.length ? <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Pesan jenis="antre" teks={teks} />
        <Kartu style={{ padding: 0 }}>
          {antrean.map((x, i) => <Pressable key={x.id} disabled={!x.galat} accessibilityRole={x.galat ? "button" : undefined} onPress={() => setPilihan(x.id)}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderBottomWidth: i < antrean.length - 1 || terakhir ? 1 : 0, borderColor: W.garis }}>
            <View style={{ flex: 1, gap: 4 }}>
              <T tebal>{x.label}</T>
              <T ukuran={13} style={{ color: x.galat ? W.merah : W.kuning }}>{x.galat ? "● Perlu diperbaiki" : "● Menunggu dikirim"}</T>
            </View>
            <Ionicons size={19} name={x.galat ? "alert-circle-outline" : "cloud-upload-outline"} color={x.galat ? W.merah : W.kuning} />
          </Pressable>)}
          {terakhir && <View style={{ padding: 14, gap: 4 }}><T tebal>{terakhir.label}</T><T ukuran={13} style={{ color: W.utamaTua }}>● Terkirim</T></View>}
        </Kartu>
      </ScrollView> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 32 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: W.utamaLatar, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="cloud-done-outline" size={34} color={W.utamaTua} />
        </View>
        <T tebal ukuran={18}>{online ? "Semua data sudah tersinkron" : "Tidak ada isian yang tertahan"}</T>
        <T redup ukuran={13} style={{ textAlign: "center" }}>Tidak ada absen atau jurnal yang tertahan di perangkat ini.</T>
        {terakhir && <T redup ukuran={13} style={{ textAlign: "center" }}>Terkirim · {terakhir.label}</T>}
      </View>}
      {!!tunggu && <View style={{ borderTopWidth: 1, borderColor: W.garis, padding: 12, paddingBottom: 12 }}>
        <Tombol jenis="garis" judul="Coba Sinkron Sekarang" memuat={mengirim} onPress={() => void kirimSekarang()} />
      </View>}
      {terpilih && (() => {
        const x = terpilih;
        return <View accessibilityViewIsModal style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "flex-end", backgroundColor: "#0007" }}>
          <View style={{ maxHeight: "85%", borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: W.putih }}>
            <ScrollView contentContainerStyle={{ gap: 10, padding: 16, paddingBottom: 12 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: W.garis, alignSelf: "center" }} />
              <Judul kecil>Perlu Perbaikan</Judul>
              <T redup>{x.label}</T>
              <Pesan jenis="galat" teks={x.galat ?? ""} />
              {x.path === "/api/absen-guru" && <T redup ukuran={13}>
                {typeof x.body.foto === "string" ? "Selfie tersimpan di HP." : "Tidak ada selfie di isian ini."}
                {typeof x.body.lat === "number" && typeof x.body.lng === "number" ? " GPS tersimpan di HP." : ""}
              </T>}
              {zona && x.body.tanggal === tanggalDiZona(zona) ? <Tombol judul="Buka & Perbaiki Isian" onPress={() => {
                tutupDetail();
                if (x.path === "/api/absen-guru") router.push({ pathname: "/absen", params: { antreanId: x.id } });
                else router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: String(x.body.jadwalId), antreanId: x.id } });
              }} /> : <>
                <T>Tanggal sudah lewat. Isian hanya dapat dikoreksi pada hari yang sama.</T>
                <Tombol jenis="garis" judul="Lihat isian" onPress={() => setRincian(rincian === x.id ? "" : x.id)} />
                {rincian === x.id && <>
                  {[["Materi", "materi"], ["KD", "kd"], ["Catatan", "catatan"], ["Status", "status"], ["Keterangan", "keterangan"], ["Lintang", "lat"], ["Bujur", "lng"]].map(([label, key]) =>
                    x.body[key] != null && <T key={key}>{label}: {String(x.body[key])}</T>)}
                  {Array.isArray(x.body.absensi) && x.body.absensi.map(a => <T key={a.siswaId}>{x.jadwal?.siswa.find(s => s.id === a.siswaId)?.nama ?? a.siswaId}, {a.status}{a.keterangan ? `, ${a.keterangan}` : ""}</T>)}
                  {typeof x.body.foto === "string" && <Image accessibilityLabel="Foto absen" source={{ uri: x.body.foto }} style={{ width: 140, height: 180 }} />}
                </>}
              </>}
              <Tombol jenis="garis" judul="Hapus dari Antrean" onPress={() => Alert.alert("Buang isian ini?", x.label, [
                { text: "Batal" }, { text: "Buang", style: "destructive", onPress: () => { void hapusDariAntrean(x.id).then(() => setPilihan("")).catch(() => Alert.alert("Gagal membuang isian.")); } },
              ])} />
              <Tombol jenis="teks" judul="Tutup" onPress={tutup} />
            </ScrollView>
          </View>
        </View>;
      })()}
    </View>
  );
}
