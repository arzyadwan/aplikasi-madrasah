import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { GalatJaringan, GalatServer, minta } from "@/lib/api";
import { isiAntrean, type ItemAntrean } from "@/lib/antrean";
import { cacheHariIni } from "@/lib/hari-ini";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { bacaJson, hapus, simpanJson } from "@/lib/penyimpanan";
import { useSaya } from "@/lib/sesi";
import { type ItemJadwal, type ResponsHariIni } from "@/lib/tipe";
import { tanggalDiZona } from "@/lib/waktu";
import { Kerangka } from "@/components/v2";
import { Pesan, Tombol, W } from "@/components/ui";
import { Ruang, kembali } from "@/components/buku";
import { FormKartu, KepalaKartu } from "@/components/form-kartu";
import { type Draf, type MateriLalu } from "@/components/isian";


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
        <KepalaKartu judul="Absen dan materi" sub="Memuat daftar siswa…" />
        <Ruang><Kerangka baris={6} /></Ruang>
      </View>
    );
  }

  if (!muatan.item) {
    return (
      <View style={{ flex: 1, backgroundColor: W.latar }}>
        <KepalaKartu judul="Absen dan materi" />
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
    <FormKartu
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
