import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Image, View } from "react-native";
import { Habis, JudulBagian, Kaki, Kepala, LayarBuku, Lembar, Ruang } from "@/components/buku";
import { Kartu } from "@/components/kartu";
import { Pesan, T, Tombol, W } from "@/components/ui";
import { hapusDariAntrean, sinkronkan, useAntrean } from "@/lib/antrean";
import { tutupKabar } from "@/lib/kabar";
import { useSesi } from "@/lib/sesi";
import { formatTanggal, tanggalDiZona } from "@/lib/waktu";

export default function BelumTerkirim() {
  const antrean = useAntrean();
  const gagal = antrean.filter(x => x.galat).length;
  const tunggu = antrean.length - gagal;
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
    tutupKabar();
    return tutupDetail;
  }, [tutupDetail]));

  async function kirimSekarang() {
    setMengirim(true);
    try {
      await sinkronkan();
    } catch {
      Alert.alert("Gagal menyimpan isian di HP.");
    } finally {
      setMengirim(false);
    }
  }

  function ringkas(x: (typeof antrean)[number]) {
    const lama = x.label.match(/^(.*?)\s*\((\d{4}-\d{2}-\d{2})\)$/);
    const [mapelLama, kelasLama] = (lama?.[1] ?? x.label).split(", ").map(teks => teks.trim());
    const tanggal = typeof x.body.tanggal === "string" ? x.body.tanggal : lama?.[2];
    const hari = !tanggal ? "" : zona && tanggal === tanggalDiZona(zona) ? "hari ini" : formatTanggal(tanggal, false);
    const datang = x.path === "/api/absen-guru";
    const kelas = x.jadwal?.kelas?.nama ?? kelasLama;
    return {
      judul: datang ? "Absen datang" : kelas ? `Absen ${kelas}` : "Absen kelas",
      ket: [datang ? "" : (x.body.mapelId && kelasLama ? mapelLama : x.jadwal?.mapel?.nama ?? mapelLama), hari].filter(Boolean).join(", "),
    };
  }

  function baris(x: (typeof antrean)[number]) {
    const { judul, ket } = ringkas(x);
    return <View key={x.id} style={{ paddingHorizontal: 14, paddingBottom: 6 }}><Kartu rupa={x.galat ? "ditolak" : "polos"} onPress={x.galat ? () => setPilihan(x.id) : undefined}
      label={[judul, ket, x.galat ?? "menunggu sinyal"].filter(Boolean).join(", ")}>
      <T berat={800} ukuran={17.5}>{judul}{!!ket && <T redup ukuran={15}>{"  "}{ket}</T>}</T>
      <T berat={x.galat ? 700 : 400} ukuran={14.5} style={{ color: x.galat ? W.merah : W.redup }}>{x.galat ?? "Tersimpan di HP"}</T>
      {!!x.galat && <T berat={700} ukuran={15} style={{ color: W.utamaTua, paddingTop: 6 }}>Perbaiki</T>}
    </Kartu></View>;
  }

  const sub = antrean.length ? `${antrean.length} isian tersimpan di HP ini` : undefined;
  return <>
    <LayarBuku kepala={<Kepala judul="Belum terkirim" sub={sub} />}
      kaki={!!tunggu && <Kaki tombol={{ judul: "Coba kirim sekarang", memuat: mengirim, onPress: () => void kirimSekarang() }} />}>
      {!!gagal && <>
        <JudulBagian>Perlu Anda perbaiki</JudulBagian>
        {antrean.filter(x => x.galat).map(baris)}
      </>}
      {!!tunggu && <>
        <JudulBagian>Menunggu sinyal</JudulBagian>
        {antrean.filter(x => !x.galat).map(baris)}
        <Ruang style={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 22 }}>
          <T redup ukuran={14.5}>Terkirim sendiri begitu ada sinyal. Anda tidak perlu mengisi ulang.</T>
        </Ruang>
      </>}
      {!antrean.length && <Habis judul="Semua sudah terkirim" ket="Tidak ada absen atau jurnal yang tertinggal di HP ini." />}
    </LayarBuku>
    {terpilih && (() => {
      const x = terpilih;
      const { judul, ket } = ringkas(x);
      return <Lembar buka onTutup={tutupDetail} judul={judul}>
        {!!ket && <T redup>{ket}</T>}
      <Pesan jenis="galat" teks={x.galat ?? ""} />
      {x.path === "/api/absen-guru" && <T redup ukuran={13}>
        {typeof x.body.foto === "string" ? "Foto tersimpan di HP." : "Tidak ada foto di isian ini."}
        {typeof x.body.lat === "number" && typeof x.body.lng === "number" ? " GPS tersimpan di HP." : ""}
      </T>}
      {zona && x.body.tanggal === tanggalDiZona(zona) ? <Tombol judul="Buka dan perbaiki isian" onPress={() => {
        tutupDetail();
        if (x.path === "/api/absen-guru") router.push({ pathname: "/absen", params: { antreanId: x.id } });
        else router.push({ pathname: "/isi/[jadwalId]", params: { jadwalId: String(x.body.jadwalId), antreanId: x.id } });
      }} /> : <>
        <T>Tanggal sudah lewat. Isian hanya bisa diperbaiki pada hari yang sama.</T>
        <Tombol jenis="garis" judul="Lihat isian" onPress={() => setRincian(rincian === x.id ? "" : x.id)} />
        {rincian === x.id && <>
          {[["Materi", "materi"], ["KD", "kd"], ["Catatan", "catatan"], ["Status", "status"], ["Keterangan", "keterangan"], ["Lintang", "lat"], ["Bujur", "lng"]].map(([label, key]) =>
            x.body[key] != null && <T key={key}>{label}: {String(x.body[key])}</T>)}
          {Array.isArray(x.body.absensi) && x.body.absensi.map(a => <T key={a.siswaId}>{x.jadwal?.siswa?.find(s => s.id === a.siswaId)?.nama ?? a.siswaId}, {a.status}{a.keterangan ? `, ${a.keterangan}` : ""}</T>)}
          {typeof x.body.foto === "string" && <Image accessibilityLabel="Foto absen" source={{ uri: x.body.foto }} style={{ width: 140, height: 180 }} />}
        </>}
      </>}
      <Tombol jenis="garis" judul="Hapus isian" onPress={() => Alert.alert("Buang isian ini?", ringkas(x).judul, [
        { text: "Batal" }, { text: "Buang", style: "destructive", onPress: () => { void hapusDariAntrean(x.id).then(tutupDetail).catch(() => Alert.alert("Gagal membuang isian.")); } },
      ])} />
      <Tombol jenis="teks" judul="Tutup" onPress={tutupDetail} />
      </Lembar>;
    })()}
  </>;
}
