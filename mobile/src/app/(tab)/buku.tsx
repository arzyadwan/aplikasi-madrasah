import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Fragment, useCallback, useState } from "react";
import { BackHandler, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DetailPertemuan } from "@/components/detail-pertemuan";
import { TabelSiswa } from "@/components/tabel-siswa";
import { Judul, Kartu, Layar, Pesan, T, Tombol, W } from "@/components/ui";
import { KartuDaftar, Kerangka } from "@/components/v2";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import type { Pertemuan, PilihanBuku, ResponsBuku } from "@/lib/tipe";
import { bulanTerakhir, formatBulan, formatTanggal, tanggalDiZona, teksJam } from "@/lib/waktu";

const tanpaTahun = (tgl: string) => formatTanggal(tgl).replace(/ \d{4}$/, "");
const namaPilihan = (p: PilihanBuku) => `${p.kelas} · ${singkatMapel(p.mapel)}`;
const kunciPilihan = (p: PilihanBuku) => `${p.kelasId}|${p.mapelId}`;

export default function Riwayat() {
  const { zona } = useSaya();
  const { top } = useSafeAreaInsets();
  const bulanIni = bulanTerakhir(tanggalDiZona(zona), 6);
  const [mengajar, setMengajar] = useState(false);
  const [kelas, setKelas] = useState<PilihanBuku | null>(null);
  const [bulan, setBulan] = useState(bulanIni[0]);
  const [memilih, setMemilih] = useState(false);
  const [tabel, setTabel] = useState(false);
  const [detail, setDetail] = useState<{ p: Pertemuan; ke?: number } | null>(null);

  const buku = useMuat<ResponsBuku>(`/api/m/buku${kelas ? `?${new URLSearchParams({ kelas: kelas.kelasId, mapel: kelas.mapelId })}` : ""}`);
  const riwayat = useMuat<{ riwayat: Pertemuan[] }>(mengajar ? `/api/m/riwayat?bulan=${bulan}` : null);
  const { muat: muatBuku } = buku;
  const { muat: muatRiwayat } = riwayat;
  const muat = mengajar ? muatRiwayat : muatBuku;
  useSegarkan(muat);
  const { galat, memuat } = mengajar ? riwayat : buku;

  const aktif = kelas ?? buku.data?.aktif ?? null;
  const pertemuan = buku.data?.pertemuan ?? [];
  const semester = buku.data ? `${buku.data.semester === 1 ? "Ganjil" : "Genap"} ${buku.data.tahunAjaran}` : "";
  const konteks = aktif ? [namaPilihan(aktif), semester].filter(Boolean).join(" · ") : "";
  const tercatat = pertemuan.reduce((n, p) => n + p.rekap.H + p.rekap.S + p.rekap.I + p.rekap.A, 0);
  const persen = tercatat ? Math.round(100 * pertemuan.reduce((n, p) => n + p.rekap.H, 0) / tercatat) : null;
  const diajar = riwayat.data?.riwayat ?? [];
  const hari = [...new Set(diajar.map(p => p.tanggal))];

  const kembali = useCallback(() => { if (detail) setDetail(null); else setTabel(false); }, [detail]);
  const didalam = !!detail || tabel;
  useFocusEffect(useCallback(() => {
    if (!didalam) return;
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => { kembali(); return true; });
    return () => langganan.remove();
  }, [didalam, kembali]));

  const tampil = (ya: boolean) => ({ flex: 1, display: ya ? "flex" : "none" } as const);
  return <View style={{ flex: 1, backgroundColor: W.latar }}>
    <StatusBar style="dark" />
    <View style={[tampil(!didalam), { paddingTop: top }]}>
      <Layar segarkan={muat} memuat={memuat}>
        <T accessibilityRole="header" berat={800} ukuran={21}>Riwayat</T>
        <View accessibilityRole="tablist" style={r.tabBar}>
          {(["Buku Absen", "Mengajar"] as const).map((label, i) => {
            const pilih = mengajar === !!i;
            return <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: pilih }} onPress={() => setMengajar(!!i)} style={[r.tab, pilih && r.tabAktif]}>
              <T tebal={pilih} style={{ color: pilih ? W.utamaTua : W.redup }}>{label}</T>
            </Pressable>;
          })}
        </View>
        {(mengajar || aktif) && <Pressable accessibilityRole="button" accessibilityLabel={mengajar ? `Ganti bulan, ${formatBulan(bulan)}` : `Ganti kelas, ${konteks}`}
          disabled={!mengajar && !buku.data} onPress={() => setMemilih(true)} style={r.pemilih}>
          <T tebal numberOfLines={1} style={{ flex: 1 }}>{mengajar ? formatBulan(bulan) : konteks}</T><Ionicons name="chevron-down" size={18} color={W.redup} />
        </Pressable>}
        {galat && <><Pesan jenis="galat" teks={galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
        {memuat && !(mengajar ? riwayat.data : buku.data) && <Kerangka baris={5} />}

        {!mengajar && buku.data && (!aktif ? <Kartu><T redup>Anda belum punya jadwal mengajar.</T></Kartu>
          : !pertemuan.length ? <Kartu><T redup>Belum ada pertemuan tercatat semester ini. Isi absen dari tab Jadwal.</T></Kartu> : <>
            <View style={r.ringkas}>
              <View style={{ flex: 1 }}>
                <T berat={700} ukuran={16}>{pertemuan.length} pertemuan</T>
                {persen != null && <T redup ukuran={13}>{persen}% hadir</T>}
              </View>
              <Tombol jenis="garis" judul="Tabel siswa" ikon={<Ionicons name="grid-outline" size={17} color={W.utama} />} onPress={() => setTabel(true)} />
            </View>
            <KartuDaftar>{[...pertemuan].reverse().map((p, i) => <BarisPertemuan key={p.id} p={p} judul={tanpaTahun(p.tanggal)} kanan={`ke-${p.ke}`}
              akhir={i === pertemuan.length - 1} onPress={() => setDetail({ p, ke: p.ke })} />)}</KartuDaftar>
          </>)}

        {mengajar && riwayat.data && (!hari.length ? <Kartu><T redup>Tidak ada pertemuan yang Anda isi pada {formatBulan(bulan)}.</T></Kartu>
          : hari.map(tgl => {
            const isi = diajar.filter(p => p.tanggal === tgl);
            return <Fragment key={tgl}>
              <T tebal style={{ marginTop: 6 }}>{tanpaTahun(tgl)}</T>
              <KartuDaftar>{isi.map((p, i) => <BarisPertemuan key={p.id} p={p} judul={`${p.kelas} · ${singkatMapel(p.mapel)}`} kanan={`Jam ${teksJam(p.jamMulai, p.jamSelesai)}`}
                akhir={i === isi.length - 1} onPress={() => setDetail({ p })} />)}</KartuDaftar>
            </Fragment>;
          }))}
      </Layar>
    </View>
    {tabel && buku.data && <View style={tampil(!detail)}>
      <TabelSiswa konteks={konteks} siswa={buku.data.siswa} pertemuan={pertemuan} onKembali={kembali} onPertemuan={p => setDetail({ p, ke: p.ke })} />
    </View>}
    {detail && <DetailPertemuan p={detail.p} ke={detail.ke} onKembali={kembali} />}
    <Pemilih tampil={memilih} judul={mengajar ? "Pilih bulan" : "Pilih kelas dan mapel"} onTutup={() => setMemilih(false)}
      nilai={mengajar ? bulan : aktif ? kunciPilihan(aktif) : ""}
      pilihan={mengajar ? bulanIni.map(b => ({ kunci: b, label: formatBulan(b) })) : (buku.data?.pilihan ?? []).map(p => ({ kunci: kunciPilihan(p), label: namaPilihan(p) }))}
      onPilih={kunci => {
        if (mengajar) setBulan(kunci); else setKelas(buku.data?.pilihan.find(p => kunciPilihan(p) === kunci) ?? null);
        setMemilih(false);
      }} />
  </View>;
}

function BarisPertemuan({ p, judul, kanan, akhir, onPress }: { p: Pertemuan; judul: string; kanan: string; akhir: boolean; onPress: () => void }) {
  const status = p.diperiksa ? "Diperiksa, terkunci" : p.pengganti ? "Sebagai pengganti" : "Terkirim";
  const warna = p.diperiksa ? W.redup : p.pengganti ? W.kuning : W.utamaTua;
  const rekap = (["H", "S", "I", "A"] as const).filter(k => k === "H" || p.rekap[k]).map(k => `${p.rekap[k]} ${k}`).join(" · ");
  return <Pressable accessibilityRole="button" accessibilityLabel={`${judul}, ${kanan}, ${p.materi}, ${status}, ${rekap}`} onPress={onPress}
    style={({ pressed }) => [r.baris, !akhir && r.garis, pressed && { opacity: 0.7 }]}>
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <T berat={700} ukuran={15}>{judul}</T>
      <T numberOfLines={1}>{p.materi || "Materi belum diisi"}</T>
      <View style={r.status}>
        <Ionicons name={p.diperiksa ? "lock-closed-outline" : "ellipse"} size={p.diperiksa ? 13 : 7} color={warna} />
        <T ukuran={13} style={{ color: warna }}>{status}</T>
        <T redup ukuran={13} style={{ marginLeft: 6 }}>{rekap}</T>
      </View>
    </View>
    <T redup ukuran={13}>{kanan}</T>
    <Ionicons name="chevron-forward" size={17} color={W.redup} />
  </Pressable>;
}

function Pemilih({ tampil, judul, pilihan, nilai, onPilih, onTutup }: {
  tampil: boolean; judul: string; pilihan: { kunci: string; label: string }[]; nilai: string; onPilih: (kunci: string) => void; onTutup: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  return <Modal visible={tampil} transparent animationType="slide" statusBarTranslucent onRequestClose={onTutup}>
    <Pressable accessibilityLabel="Tutup pilihan" style={{ flex: 1, backgroundColor: "#0006" }} onPress={onTutup} />
    <View accessibilityViewIsModal style={[r.panel, { paddingBottom: bottom + 12 }]}>
      <View style={r.gagang} />
      <Judul kecil>{judul}</Judul>
      <ScrollView>{pilihan.map((p, i) => <Pressable key={p.kunci} accessibilityRole="radio" accessibilityState={{ checked: p.kunci === nilai }} onPress={() => onPilih(p.kunci)}
        style={[r.opsi, i < pilihan.length - 1 && r.garis]}>
        <T tebal={p.kunci === nilai} style={{ flex: 1, color: p.kunci === nilai ? W.utamaTua : W.teks }}>{p.label}</T>
        {p.kunci === nilai && <Ionicons name="checkmark" size={20} color={W.utama} />}
      </Pressable>)}</ScrollView>
    </View>
  </Modal>;
}

const r = StyleSheet.create({
  tabBar: { flexDirection: "row", borderBottomWidth: 1, borderColor: W.garis },
  tab: { flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", borderBottomWidth: 2, borderColor: "transparent" },
  tabAktif: { borderColor: W.utama },
  pemilih: { minHeight: 46, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 8, borderWidth: 1, borderColor: W.garis, backgroundColor: W.putih },
  ringkas: { flexDirection: "row", alignItems: "center", gap: 12 },
  baris: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 11 },
  garis: { borderBottomWidth: 1, borderColor: W.garis },
  status: { flexDirection: "row", alignItems: "center", gap: 5 },
  panel: { maxHeight: "75%", padding: 16, gap: 8, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: W.putih },
  gagang: { width: 38, height: 4, alignSelf: "center", borderRadius: 2, backgroundColor: W.garis },
  opsi: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 8 },
});
