/** Absen dan materi dalam satu layar: seluruh kelas terlihat, guru hanya menyentuh yang tidak masuk. Tampilan coba, dinyalakan di Akun. */
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { JARAK_NAMA, susunNama, tataNama } from "@/lib/garis-hari";
import { usePapanKetik } from "@/lib/papan-ketik";
import { hitungHadir, LABEL_STATUS_SISWA, type StatusSiswa } from "@/lib/tipe";
import { formatTanggal, jamTitik, rentangWaktu, tambahHari } from "@/lib/waktu";
import { kembali, Lembar, Opsi, Ruang, Tanda } from "./buku";
import { useIsian, type PropsIsian } from "./isian";
import { BarGelap, GARIS_TEGAS, RUPA, TandaSiswa, TautanKartu, teksTidakMasuk, TombolKartu } from "./kartu";
import { StatusSinkron } from "./status-sinkron";
import { huruf, Masukan, Pesan, T, W } from "./ui";
import { getar } from "./v2";

const PILIHAN = ["S", "I", "A"] as const;
const WARNA = { S: { utama: W.biru, muda: "#DCE6FA" }, I: { utama: W.biru, muda: "#EDF2FD" }, A: { utama: W.merah, muda: "#FBE0DD" } };

export function KepalaKartu({ judul, sub, kanan, onKembali = kembali }: { judul: string; sub?: string; kanan?: ReactNode; onKembali?: () => void }) {
  const { top } = useSafeAreaInsets();
  return <View style={[g.kepala, { paddingTop: top + 4 }]}>
    <BarGelap />
    <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={onKembali} style={g.balik}><Ionicons name="arrow-back" size={24} color={W.utamaTua} /></Pressable>
    <View style={{ flex: 1, minWidth: 0 }}>
      <T accessibilityRole="header" ringkas berat={800} ukuran={25} style={{ color: W.utamaTua, letterSpacing: -0.6, lineHeight: 31 }}>{judul}</T>
      {!!sub && <T numberOfLines={2} berat={600} ukuran={15} style={{ lineHeight: 19 }}>{sub}</T>}
    </View>
    {kanan}
    <StatusSinkron warna={W.utamaTua} />
  </View>;
}

/** "Lanjutan materi Kamis" bila belum sepekan, selebihnya tanggalnya. */
function asalMateri(tanggal: string | undefined, hariIni: string) {
  if (!tanggal) return "Lanjutan materi lalu";
  if (tanggal === hariIni) return "Lanjutan jam tadi";
  return `Lanjutan materi ${tanggal > tambahHari(hariIni, -7) ? formatTanggal(tanggal).split(",")[0] : formatTanggal(tanggal, false).replace(/ \d{4}$/, "")}`;
}

export function FormKartu(props: PropsIsian) {
  const { item, draf, tanggal } = props;
  const {
    p, bolehIsi, editable, terkunci, pengganti, namaGuru, aktif, tanpaSinyal, proses, pesan, alasan, belumBuka,
    isian, tidakHadir, gantiStatus, ubahKeterangan, sebelum, hadirSemua,
    materi, setMateri, materiLalu, kd, setKd, catatan, setCatatan,
    ganti, mapel, mapelId, ubahMapel, mapelGalat, pilihMapel, setPilihMapel, simpan,
  } = useIsian(props, () => {});
  const [bagian, setBagian] = useState<"nama" | "materi">("nama");
  const [dipilih, setDipilih] = useState<string | null>(null);
  const [tinggi, setTinggi] = useState(0);
  const kolomMateri = useRef<ComponentRef<typeof TextInput>>(null);

  const adaMateri = !!materi.trim();
  const saran = materiLalu?.materi.trim();
  const rekap = hitungHadir(Object.values(isian).map((x) => x.status));
  const [mulai, selesai] = rentangWaktu(item.waktu).map(jamTitik);
  const siswaDipilih = item.siswa.find((s) => s.id === dipilih);
  // Mapel di kepala layar mengikuti yang benar-benar diajarkan, karena guru pengganti membawa mapelnya sendiri
  const bisaPilihMapel = bolehIsi && !!ganti && ganti.pilihan.length > 1;
  const namaMapel = ((bolehIsi ? mapel : p?.mapel) ?? item.mapel).nama;
  const petunjuk = aktif && !alasan ? "Isian sebelumnya masih tersimpan di HP." : draf ? "Melanjutkan isian yang belum dikirim."
    : "Sentuh nama yang tidak masuk. Yang lain otomatis hadir.";

  useEffect(() => {
    if (bagian !== "materi") return;
    const id = requestAnimationFrame(() => kolomMateri.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [bagian]);
  useFocusEffect(useCallback(() => {
    if (bagian !== "materi") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { setBagian("nama"); return true; });
    return () => sub.remove();
  }, [bagian]));

  // Sentuhan pertama menandai alpa dan memilih namanya, sentuhan kedua mengembalikannya hadir
  const sentuh = useCallback((id: string, status: StatusSiswa, terpilih: boolean) => {
    if (status === "H") { gantiStatus(id, "A"); setDipilih(id); }
    else if (terpilih) { gantiStatus(id, status); setDipilih(null); }
    else { getar(); setDipilih(id); }
  }, [gantiStatus]);

  function aksi() {
    if (!mapel) setPilihMapel(true);
    else if (!adaMateri) setBagian("materi");
    else void simpan();
  }

  // Tinggi sel ditetapkan sekali saat layar dibuka, supaya nama tidak bergeser sewaktu guru menyentuhnya
  const { kolom, tinggiSel } = tataNama(tinggi, item.siswa.length);

  const daftarNama = <View style={g.nama}>{susunNama(item.siswa, kolom).map((baris) => <View key={baris[0].nomor} style={g.barisNama}>
    {baris.map(({ nomor, siswa: s }) => <SelNama key={s.id} id={s.id} nama={s.nama} nomor={nomor} tinggi={tinggiSel}
      status={belumBuka && !p ? undefined : isian[s.id].status} dipilih={dipilih === s.id} aktif={editable} onSentuh={sentuh} />)}
    {baris.length < kolom && <View style={{ flex: 1 }} />}
  </View>)}</View>;

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: W.putih }} behavior="padding">
    <KepalaKartu judul={item.kelas.nama} sub={!pengganti ? namaMapel : bisaPilihMapel ? `Menggantikan ${namaGuru}` : `${namaMapel}, menggantikan ${namaGuru}`}
      onKembali={() => { if (bagian === "materi") setBagian("nama"); else kembali(); }}
      kanan={mulai && <View accessible style={{ alignItems: "flex-end" }}>
        <T ringkas ukuran={14} berat={600}>{mulai}–{selesai}</T>
        <T ringkas redup ukuran={13.5}>{item.jamSelesai - item.jamMulai + 1} jam</T>
      </View>} />
    {pesan || alasan ? <Ruang style={g.pesan}>{pesan ? <Pesan {...pesan} /> : <Pesan jenis="galat" teks={alasan!} />}</Ruang>
      : !!terkunci && <View accessible style={g.terkunci}>
        <View style={{ width: 44, alignItems: "center" }}><Ionicons name={belumBuka ? "time-outline" : "lock-closed"} size={18} color={W.redup} /></View>
        <T berat={600} ukuran={14.5} style={{ flex: 1 }}>{terkunci}</T>
      </View>}
    {bisaPilihMapel && <View style={g.mapel}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Mapel yang Anda ajarkan, ${mapel?.nama ?? "belum dipilih"}. Ketuk untuk mengganti`} disabled={!editable}
        onPress={() => setPilihMapel(true)} style={[g.kotak, mapelGalat && { borderColor: W.merah }]}>
        <View style={{ flex: 1 }}>
          <T redup ukuran={12.5}>Mapel yang Anda ajarkan</T>
          <T ringkas berat={700} ukuran={15.5}>{mapel?.nama ?? "Pilih mapel"}</T>
        </View>
        <Ionicons name="chevron-down" size={18} color={W.redup} />
      </Pressable>
      {mapelGalat && <Tanda nada="salah" teks="Pilih mapel yang Anda ajarkan." />}
    </View>}

    {bagian === "nama" ? <>
      <View style={{ flex: 1 }} onLayout={(e) => { const h = Math.floor(e.nativeEvent.layout.height); setTinggi((lama) => lama || h); }}>
        <ScrollView contentContainerStyle={{ opacity: tinggi ? 1 : 0 }}>
          {item.siswa.length ? daftarNama : <Ruang><T redup>Belum ada siswa di kelas ini.</T></Ruang>}
          {!bolehIsi && (!belumBuka || !!p) && <View style={g.rincian}>
            <Rincian judul="Materi" isi={materi || "Belum diisi"} />
            {tidakHadir.map((s) => <Rincian key={s.id} judul={`${s.nama}, ${LABEL_STATUS_SISWA[isian[s.id].status].toLowerCase()}`} isi={isian[s.id].keterangan || "Tanpa keterangan"} />)}
            {!!kd && <Rincian judul="KD atau tujuan pembelajaran" isi={kd} />}
            {!!catatan && <Rincian judul="Catatan untuk kepala madrasah" isi={catatan} />}
          </View>}
        </ScrollView>
      </View>
      {bolehIsi && <>
        <View accessibilityLiveRegion="polite" style={g.pilih}>
          {siswaDipilih ? <>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T numberOfLines={2} berat={700} ukuran={15} style={{ lineHeight: 18 }}>{siswaDipilih.nama}</T>
              <T redup ringkas ukuran={12.5}>Sentuh lagi bila hadir</T>
            </View>
            <View style={{ flexDirection: "row", gap: 4 }}>{PILIHAN.map((k) => {
              const ini = isian[siswaDipilih.id].status === k;
              return <Pressable key={k} accessibilityRole="button" accessibilityLabel={`${siswaDipilih.nama}, ${LABEL_STATUS_SISWA[k]}`} accessibilityState={{ selected: ini, disabled: !editable }} disabled={!editable}
                onPress={() => { if (!ini) gantiStatus(siswaDipilih.id, k); }} style={({ pressed }) => [g.status, ini && { backgroundColor: WARNA[k].utama, borderColor: WARNA[k].utama }, pressed && { opacity: 0.7 }]}>
                <T ringkas berat={700} ukuran={15} style={{ color: ini ? W.putih : W.teks }}>{LABEL_STATUS_SISWA[k]}</T>
              </Pressable>;
            })}</View>
          </> : <T redup ukuran={14.5} style={{ flex: 1 }}>{petunjuk}</T>}
        </View>
        <View style={g.materi}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Materi dan catatan, ${adaMateri ? materi : "belum diisi"}. Ketuk untuk menulis`} onPress={() => setBagian("materi")}
            style={({ pressed }) => [g.kotak, { flex: 1 }, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T redup ringkas ukuran={12.5}>{adaMateri && saran === materi.trim() ? asalMateri(materiLalu?.tanggal, tanggal) : "Materi dan catatan"}</T>
              <T numberOfLines={1} berat={adaMateri ? 700 : 500} ukuran={15.5} style={!adaMateri && { color: W.redup }}>{adaMateri ? materi.trim().replace(/\s+/g, " ") : "Tulis materi"}</T>
            </View>
          </Pressable>
          {!adaMateri && !!saran && <Pressable accessibilityRole="button" accessibilityLabel={`Lanjutkan materi lalu, ${saran}`} disabled={!editable} onPress={() => { getar(); setMateri(saran); }}
            style={({ pressed }) => [g.lanjut, pressed && { opacity: 0.7 }]}>
            <T ringkas ukuran={12.5} style={{ color: W.utamaTua }}>Lanjutkan materi lalu</T>
            <T numberOfLines={1} berat={700} ukuran={15} style={{ color: W.utamaTua }}>{saran}</T>
          </Pressable>}
        </View>
      </>}
    </> : <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={g.panel}>
      <TautanKartu judul="Kembali ke daftar nama" onPress={() => setBagian("nama")} />
      <View style={{ gap: 6 }}>
        <T berat={700} ukuran={15.5}>{item.tatapMukaKe && !pengganti ? `Materi pertemuan ke-${item.tatapMukaKe}` : "Materi yang diajarkan"}</T>
        <TextInput ref={kolomMateri} accessibilityLabel="Materi yang diajarkan" multiline editable={editable} value={materi} onChangeText={setMateri} maxFontSizeMultiplier={1.3}
          placeholder="Tulis materi hari ini" placeholderTextColor={W.redup} style={[g.masukan, g.masukanMateri, huruf(600)]} />
        {!adaMateri && !!saran && <Pressable accessibilityRole="button" disabled={!editable} onPress={() => { getar(); setMateri(saran); }} style={({ pressed }) => [g.lanjut, pressed && { opacity: 0.7 }]}>
          <T ukuran={14} style={{ color: W.utamaTua }}>Lanjutkan materi lalu</T>
          <T berat={700} ukuran={15} style={{ color: W.utamaTua }}>{saran}</T>
        </Pressable>}
      </View>
      <View style={g.judulPanel}>
        <T berat={700} ukuran={15.5}>{tidakHadir.length ? "Siswa tidak masuk" : "Semua siswa hadir"}</T>
        {(tidakHadir.length > 0 || !!sebelum) && <TautanKartu judul={sebelum ? "Urungkan" : "Hadir semua"} onPress={() => { hadirSemua(); setDipilih(null); }} />}
      </View>
      {tidakHadir.map((s) => {
        const { status, keterangan } = isian[s.id];
        return <View key={s.id} style={{ gap: 6 }}>
          <View style={g.siswa}><T berat={600} ukuran={15} style={{ flex: 1 }}>{s.nama}</T>{status !== "H" && <TandaSiswa status={status} ukuran={23} />}</View>
          <Masukan label={`Keterangan ${s.nama}`} sembunyikanLabel editable={editable} placeholder="Keterangan, boleh kosong" value={keterangan} style={g.masukan} onChangeText={(teks) => ubahKeterangan(s.id, teks)} />
        </View>;
      })}
      <Masukan label="KD atau tujuan pembelajaran" placeholder="Boleh kosong" editable={editable} value={kd} onChangeText={setKd} style={g.masukan} />
      <Masukan label="Catatan untuk kepala madrasah" placeholder="Boleh kosong" multiline editable={editable} value={catatan} onChangeText={setCatatan} style={g.masukan} />
    </ScrollView>}

    {bolehIsi && <KakiIsian judul={`${rekap.H} hadir`} sub={teksTidakMasuk(rekap) || "Semua masuk"}>
      <TombolKartu judul={!mapel ? "Pilih mapel" : !adaMateri && bagian === "nama" ? "Isi materi" : tanpaSinyal ? "Simpan di HP" : "Simpan"} onPress={aksi}
        nonaktif={!item.siswa.length || (bagian === "materi" && !!mapel && !adaMateri)} memuat={proses} />
    </KakiIsian>}
    {ganti && <Lembar buka={pilihMapel} judul="Mapel yang Anda ajarkan" onTutup={() => setPilihMapel(false)}>
      {[...ganti.pilihan].sort((a, b) => Number(b.id === item.mapel.id) - Number(a.id === item.mapel.id)).map((m) =>
        <Opsi key={m.id} teks={m.id === item.mapel.id ? `${m.nama} (mapel semula)` : m.nama} dipilih={m.id === mapelId} onPress={() => ubahMapel(m.id)} />)}
    </Lembar>}
  </KeyboardAvoidingView>;
}

/** Huruf S, I, atau A menempati tempat nomor. Lebar nama jadi tidak berubah saat ditandai, dan nama panjang tetap terbaca utuh. */
const SelNama = memo(function SelNama({ id, nama, nomor, status, dipilih, tinggi, aktif, onSentuh }: {
  id: string; nama: string; nomor: number; status?: StatusSiswa; dipilih: boolean; tinggi: number; aktif: boolean; onSentuh: (id: string, status: StatusSiswa, terpilih: boolean) => void;
}) {
  const tidakMasuk = status && status !== "H" ? status : null;
  return <Pressable accessibilityRole="button" accessibilityLabel={status ? `${nomor}. ${nama}, ${LABEL_STATUS_SISWA[status].toLowerCase()}` : `${nomor}. ${nama}`} accessibilityState={{ selected: dipilih, disabled: !aktif }}
    disabled={!aktif} onPress={() => { if (status) onSentuh(id, status, dipilih); }}
    style={({ pressed }) => [g.sel, { minHeight: tinggi, backgroundColor: !tidakMasuk ? RUPA.nanti.latar : dipilih ? W.putih : WARNA[tidakMasuk].muda }, tidakMasuk && dipilih && { borderColor: WARNA[tidakMasuk].utama }, pressed && { opacity: 0.7 }]}>
    <View style={g.nomor}>{tidakMasuk ? <TandaSiswa status={tidakMasuk} ukuran={22} /> : <T ringkas redup ukuran={12}>{nomor}</T>}</View>
    <T numberOfLines={3} berat={600} ukuran={14} style={g.namaSiswa}>{nama}</T>
  </Pressable>;
});

function Rincian({ judul, isi }: { judul: string; isi: string }) {
  return <View accessible><T redup ukuran={13.5}>{judul}</T><T berat={600} ukuran={15.5}>{isi}</T></View>;
}

function KakiIsian({ judul, sub, children }: { judul: string; sub: string; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const mengetik = usePapanKetik();
  return <View style={[g.kaki, { paddingBottom: mengetik ? 10 : Math.max(12, bottom + 8) }]}>
    <View accessible accessibilityLiveRegion="polite" style={{ flex: 1, minWidth: 0 }}>
      <T ringkas berat={800} ukuran={17.5}>{judul}</T>
      <T redup numberOfLines={2} ukuran={13.5}>{sub}</T>
    </View>
    <View style={{ width: "48%" }}>{children}</View>
  </View>;
}

const g = StyleSheet.create({
  kepala: { flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4, paddingRight: 14, paddingBottom: 8, backgroundColor: W.putih },
  balik: { width: 44, height: 48, alignItems: "center", justifyContent: "center" },
  pesan: { paddingTop: 0, paddingBottom: 8, paddingHorizontal: 12 },
  terkunci: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingLeft: 4, paddingRight: 16, paddingTop: 2, paddingBottom: 10 },
  mapel: { paddingHorizontal: 12, paddingBottom: 8, gap: 4 },
  kotak: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 50, paddingHorizontal: 11, paddingVertical: 4, borderWidth: 2, borderColor: GARIS_TEGAS, borderRadius: 6, backgroundColor: W.putih },
  nama: { gap: JARAK_NAMA, paddingHorizontal: 12 },
  barisNama: { flexDirection: "row", gap: JARAK_NAMA },
  sel: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 3, paddingRight: 4, borderRadius: 5, borderWidth: 2.5, borderColor: "transparent" },
  nomor: { width: 22, alignItems: "center" },
  namaSiswa: { flex: 1, minWidth: 0, lineHeight: 17 },
  pilih: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, paddingVertical: 4, paddingLeft: 16, paddingRight: 12 },
  status: { width: 62, height: 46, borderRadius: 6, borderWidth: 2, borderColor: GARIS_TEGAS, alignItems: "center", justifyContent: "center" },
  materi: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingBottom: 10 },
  lanjut: { flex: 1, minHeight: 50, justifyContent: "center", paddingHorizontal: 11, paddingVertical: 4, borderRadius: 6, backgroundColor: RUPA.isi.latar },
  panel: { gap: 14, paddingHorizontal: 16, paddingBottom: 24 },
  judulPanel: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  siswa: { flexDirection: "row", alignItems: "center", gap: 8 },
  masukan: { minHeight: 48, borderRadius: 6, borderWidth: 2, borderColor: GARIS_TEGAS, paddingHorizontal: 12, paddingVertical: 11 },
  masukanMateri: { minHeight: 84, fontSize: 16, color: W.teks, textAlignVertical: "top" },
  rincian: { gap: 12, paddingHorizontal: 16, paddingTop: 16 },
  kaki: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, paddingLeft: 16, paddingRight: 12, borderTopWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
});
