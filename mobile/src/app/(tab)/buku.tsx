import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { BackHandler, View } from "react-native";
import { JudulBagian, Kepala, LayarBuku, Lembar, Opsi, Pemilih, Pilih, Ruang, TANDA } from "@/components/buku";
import { BarisKartu, RekapKartu } from "@/components/kartu";
import { DetailPertemuan, teksPengganti } from "@/components/detail-pertemuan";
import { TabelSiswa } from "@/components/tabel-siswa";
import { Pesan, T, Tombol } from "@/components/ui";
import { Kerangka } from "@/components/v2";
import { useMuat, useSegarkan } from "@/lib/muat";
import { singkatMapel } from "@/lib/nama";
import { useSaya } from "@/lib/sesi";
import { teksRekap, type Pertemuan, type PilihanBuku, type ResponsBuku } from "@/lib/tipe";
import { bulanTerakhir, formatBulan, formatTanggal, jamTitik, rentangWaktu, tanggalDiZona, teksJam } from "@/lib/waktu";

type Entri = Pertemuan & { ke?: number };
const SEMUA = "semua";
const kunciPilihan = (p: PilihanBuku) => `${p.kelasId}|${p.mapelId}`;
const namaPilihan = (p: PilihanBuku) => `${p.kelas}, ${singkatMapel(p.mapel)}`;

export default function Riwayat() {
  const { zona, pengguna } = useSaya();
  const hariIni = tanggalDiZona(zona);
  const bulanIni = bulanTerakhir(hariIni, 6);
  const [kelas, setKelas] = useState<PilihanBuku | null>(null);
  const [saringan, setSaringan] = useState(SEMUA);
  const [bulan, setBulan] = useState(bulanIni[0]);
  const [memilih, setMemilih] = useState<"kelas" | "bulan" | null>(null);
  const [tabel, setTabel] = useState(false);
  const [detail, setDetail] = useState<Entri | null>(null);

  const buku = useMuat<ResponsBuku>(`/api/m/buku${kelas ? `?${new URLSearchParams({ kelas: kelas.kelasId, mapel: kelas.mapelId })}` : ""}`);
  const riwayat = useMuat<{ riwayat: Entri[] }>(!tabel ? `/api/m/riwayat?bulan=${bulan}` : null);
  const gabungan = !tabel && saringan === SEMUA && !riwayat.galat;
  const aktif = kelas ?? buku.data?.aktif ?? null;
  const pilihanBuku = buku.data?.pilihan ?? [];
  const { muat: muatBuku } = buku;
  const { muat: muatRiwayat } = riwayat;
  const muat = useCallback(() => {
    muatBuku();
    if (!tabel && saringan === SEMUA) muatRiwayat();
  }, [muatBuku, muatRiwayat, saringan, tabel]);
  useSegarkan(muat);

  const sumber = gabungan ? riwayat : buku;
  const daftar = gabungan ? riwayat.data?.riwayat ?? [] : buku.data?.pertemuan ?? [];
  const grup = new Map<string, Entri[]>();
  for (const p of [...daftar].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.jamMulai - a.jamMulai)) {
    const isi = grup.get(p.tanggal);
    if (isi) isi.push(p);
    else grup.set(p.tanggal, [p]);
  }

  const pilihan = [
    ...(!tabel && riwayat.data ? [{ kunci: SEMUA, label: "Semua" }] : []),
    ...pilihanBuku.map(p => ({ kunci: kunciPilihan(p), label: namaPilihan(p) })),
  ];
  const nilai = gabungan ? SEMUA : aktif ? kunciPilihan(aktif) : "";
  const pilihKelas = (kunci: string) => {
    setSaringan(kunci);
    if (kunci !== SEMUA) setKelas(pilihanBuku.find(p => kunciPilihan(p) === kunci) ?? null);
    setMemilih(null);
  };

  const kembali = useCallback(() => {
    if (detail) setDetail(null);
    else setTabel(false);
  }, [detail]);
  useFocusEffect(useCallback(() => {
    if (!detail && !tabel) return;
    const langganan = BackHandler.addEventListener("hardwareBackPress", () => { kembali(); return true; });
    return () => langganan.remove();
  }, [detail, tabel, kembali]));

  const opsiLembar = memilih === "bulan" ? bulanIni.map(kunci => ({ kunci, label: formatBulan(kunci) })) : pilihan;
  return <View style={{ flex: 1 }}>
    <View style={{ flex: 1, display: detail ? "none" : "flex" }}>
      <LayarBuku kepala={<Kepala judul="Riwayat mengajar" akar />} segarkan={muat} memuat={sumber.memuat}>
        <Ruang>
          <Pilih nilai={tabel ? "tabel" : "daftar"} onUbah={k => setTabel(k === "tabel")}
            pilihan={[{ kunci: "daftar", label: "Daftar" }, { kunci: "tabel", label: "Buku absen" }]} />
          {!!pilihan.length && (pilihan.length <= 5
            ? <Pilih nilai={nilai} onUbah={pilihKelas} pilihan={pilihan.map(p => ({
              ...p,
              label: p.kunci === SEMUA ? p.label : pilihanBuku.filter(k => k.kelas === p.label.split(",")[0]).length > 1 ? p.label : p.label.split(",")[0],
            }))} />
            : <Pemilih label="Kelas dan mata pelajaran" nilai={pilihan.find(p => p.kunci === nilai)?.label ?? "Pilih kelas"} onPress={() => setMemilih("kelas")} />)}
          {gabungan && <Pemilih label="Bulan" nilai={formatBulan(bulan)} onPress={() => setMemilih("bulan")} />}
          {sumber.galat && <><Pesan jenis="galat" teks={sumber.galat} /><Tombol jenis="garis" judul="Coba lagi" onPress={muat} /></>}
          {sumber.memuat && !sumber.data && <Kerangka baris={5} />}
        </Ruang>
        {tabel && buku.data && !!buku.data.pertemuan.length && <TabelSiswa siswa={buku.data.siswa} pertemuan={buku.data.pertemuan} onPertemuan={setDetail} />}
        {sumber.data && !daftar.length && <Ruang><T redup>{gabungan ? "Belum ada pertemuan pada bulan ini." : "Belum ada pertemuan di kelas ini."}</T></Ruang>}
        {!tabel && [...grup].map(([tgl, isi]) => <View key={tgl}>
          <JudulBagian>{tgl === hariIni ? "Hari ini" : formatTanggal(tgl).replace(/ \d{4}$/, "")}</JudulBagian>
          {isi.map(p => {
            const [mulai, selesai] = rentangWaktu(p.waktu ?? "");
            const ke = p.ke ?? buku.data?.pertemuan.find(item => item.id === p.id)?.ke;
            const jam = jamTitik(mulai) || `Jam ke-${teksJam(p.jamMulai, p.jamSelesai)}`;
            const status = p.diperiksa ? TANDA.periksa : TANDA.kirim;
            const pengganti = teksPengganti(p, pengguna.nama);
            return <BarisKartu key={p.id} rupa="isi" diperiksa={p.diperiksa} mulai={mulai} selesai={selesai} judul={p.kelas} mapel={p.materi || "Materi belum diisi"} ket={pengganti || undefined}
              label={[jam, p.kelas, p.materi, teksRekap(p.rekap), status.teks, pengganti].filter(Boolean).join(", ")}
              onPress={() => setDetail({ ...p, ke })}>
              <RekapKartu r={p.rekap} />
            </BarisKartu>;
          })}
        </View>)}
      </LayarBuku>
    </View>
    {detail && <DetailPertemuan p={detail} ke={detail.ke} onKembali={kembali} />}
    <Lembar buka={memilih !== null} judul={memilih === "bulan" ? "Pilih bulan" : "Pilih kelas dan mata pelajaran"} onTutup={() => setMemilih(null)}>
      {opsiLembar.map(p => <Opsi key={p.kunci} teks={p.label} dipilih={p.kunci === (memilih === "bulan" ? bulan : nilai)}
        onPress={() => { if (memilih === "bulan") { setBulan(p.kunci); setMemilih(null); } else pilihKelas(p.kunci); }} />)}
    </Lembar>
  </View>;
}
