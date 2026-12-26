/** Isian absen dan jurnal satu pelajaran: draf, aturan boleh mengisi, dan pengiriman. Rupanya ditentukan layar yang memakainya. */
import { useNetInfo } from "@react-native-community/netinfo";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { idBaru, kirimAtauAntre, useAntrean, type ItemAntrean } from "@/lib/antrean";
import { kabarkan } from "@/lib/kabar";
import { konfirmasi } from "@/lib/konfirmasi";
import { tanpaGelar } from "@/lib/nama";
import { hapus, simpanJson } from "@/lib/penyimpanan";
import { useSaya } from "@/lib/sesi";
import type { ItemJadwal, StatusSiswa } from "@/lib/tipe";
import { jamBuka, jamDiZona, jamTitik, tanggalDiZona } from "@/lib/waktu";
import { kembali } from "./buku";
import type { JenisPesan } from "./ui";
import { getar } from "./v2";

export type Draf = {
  /** Hanya bila menggantikan guru lain */
  mapelId?: string | null;
  materi: string;
  kd: string;
  catatan: string;
  isian: Record<string, { status: StatusSiswa; keterangan: string }>;
};

export type MateriLalu = { materi: string; tanggal?: string };

export type PropsIsian = {
  kunci: string;
  lokal?: ItemAntrean;
  draf?: Draf | null;
  item: ItemJadwal;
  materiLalu?: MateriLalu;
  tanggal: string;
  offline: boolean;
};

function akhiriKalimat(teks: string) {
  const kalimat = teks.trimEnd();
  return /[.!?]$/.test(kalimat) ? kalimat : `${kalimat}.`;
}

export function useIsian({ item, materiLalu: materiLaluJadwal, tanggal, offline, kunci, lokal, draf }: PropsIsian, saatDitolak: () => void) {
  const { pengguna, zona } = useSaya();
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
  const terkunci = belumBuka ? `Absennya bisa diisi mulai ${jamTitik(buka)}.`
    : p?.diperiksa ? "Sudah diperiksa kepala madrasah, jadi tidak bisa diubah."
      : p && p.guruId !== pengguna.id ? `Sudah diisi ${tanpaGelar(p.namaGuru)}, jadi hanya bisa dilihat.`
        : bolehIsi ? null : "Hanya bisa dilihat.";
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
  const tanpaSinyal = offline || jaringan.isConnected === false || jaringan.isInternetReachable === false;
  const [isian, setIsian] = useState<Draf["isian"]>(() => {
    const salinan = Object.fromEntries(absen.map(a => [a.siswaId, a]));
    return Object.fromEntries(
      item.siswa.map(s => {
        const nilai = draf?.isian[s.id] ?? salinan[s.id] ?? p?.absensi?.[s.id];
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
  const [pilihMapel, setPilihMapel] = useState(false);
  const pilihan = ganti?.pilihan.find(m => m.id === mapelId);
  const mapel = ganti ? pilihan : item.mapel;
  const materiLalu: MateriLalu | undefined = ganti ? pilihan?.materiLalu ?? undefined : materiLaluJadwal;
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: JenisPesan; teks: string } | null>(null);
  const [sebelum, setSebelum] = useState<Draf["isian"] | null>(null);

  const nilai = useMemo(() => ({ mapelId, materi, kd, catatan, isian }), [catatan, isian, kd, mapelId, materi]);
  const awal = useRef(nilai);
  const tertunda = useRef<Draf | null>(null);
  const selesai = useRef(false);
  const [usai, setUsai] = useState(false);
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

  const editable = bolehIsi && !proses && !usai;
  const tidakHadir = useMemo(() => item.siswa.filter(s => isian[s.id].status !== "H"), [item.siswa, isian]);

  const gantiStatus = useCallback((id: string, status: StatusSiswa) => {
    if (!editable) return;
    getar();
    setSebelum(null);
    setIsian(lama => {
      const sekarang = lama[id];
      const berikutnya = sekarang.status === status ? "H" : status;
      return {
        ...lama,
        [id]: { status: berikutnya, keterangan: berikutnya === "H" ? "" : sekarang.keterangan },
      };
    });
  }, [editable]);

  function ubahKeterangan(id: string, keterangan: string) {
    setSebelum(null);
    setIsian(lama => ({ ...lama, [id]: { ...lama[id], keterangan } }));
  }

  function hadirSemua() {
    if (sebelum) {
      setIsian(sebelum);
      setSebelum(null);
      return;
    }
    setSebelum(isian);
    setIsian(Object.fromEntries(item.siswa.map(s => [s.id, { status: "H", keterangan: "" }])));
  }

  function ubahMapel(id: string) {
    getar();
    setMapelId(id);
    setMapelGalat(false);
    setPilihMapel(false);
  }

  async function kirim() {
    if (!mapel) {
      setMapelGalat(true);
      return;
    }
    if (!materi.trim()) return;
    if (tanggal !== tanggalDiZona(zona)) {
      setPesan({ jenis: "galat", teks: "Tanggal sudah berganti." });
      return;
    }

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
      setUsai(true);
      getar("sukses");
      await tulis.current;
      await hapus(kunci);
      const akhir = hasil.status === "diantre" ? "tersimpan, terkirim sendiri nanti" : p ? "diperbarui" : "terkirim";
      kabarkan(`Absen ${item.kelas.nama} ${akhir}`, {
        label: "Ubah",
        lakukan: () => router.push({
          pathname: "/isi/[jadwalId]",
          params: { jadwalId: item.id, ...(hasil.status === "diantre" ? { antreanId: hasil.id } : {}) },
        }),
      });
      kembali();
      return;
    }

    setPesan({ jenis: "galat", teks: hasil.pesan });
    saatDitolak();
  }

  const namaGuru = tanpaGelar(item.guru.nama);

  async function simpan() {
    if (!mapel) {
      setMapelGalat(true);
      return;
    }
    if (sibuk.current || selesai.current) return;
    sibuk.current = true;
    try {
      if (pengganti && !(await konfirmasi(
        "Guru pengganti",
        akhiriKalimat(`Anda menggantikan ${namaGuru} di kelas ${item.kelas.nama} dan mengajarkan ${mapel.nama}`),
      ))) return;
      await kirim();
    } catch {
      setPesan({ jenis: "galat", teks: "Gagal menyimpan di HP. Coba lagi." });
    } finally {
      sibuk.current = false;
      setProses(false);
    }
  }

  return {
    p, belumBuka, bolehIsi, editable, terkunci, pengganti, namaGuru, aktif, tanpaSinyal, proses, pesan,
    alasan: aktif?.galat ?? lokal?.galat,
    isian, tidakHadir, gantiStatus, ubahKeterangan, sebelum, hadirSemua,
    materi, setMateri, materiLalu, kd, setKd, catatan, setCatatan,
    ganti, mapel, mapelId, ubahMapel, mapelGalat, setMapelGalat, pilihMapel, setPilihMapel,
    simpan,
  };
}
