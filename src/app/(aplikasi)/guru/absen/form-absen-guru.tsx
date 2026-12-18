"use client";

import { KartuPerhatian, Tombol } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/ikon";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { idBaru, kirimAtauAntre } from "@/lib/antrean";
import { useAntrean, useTanggalHariIni } from "@/lib/hooks-klien";
import { kecilkanFoto } from "@/lib/foto-klien";
import { dalamRadiusAbsen, jarakMeter } from "@/lib/geo";
import { LABEL_STATUS_GURU, type StatusGuru } from "@/lib/tipe";

type Lokasi = { lat: number; lng: number; akurasi: number };

const IKON_STATUS: Record<StatusGuru, NamaIkon> = { HADIR: "centang", IZIN: "dokumen", SAKIT: "hati", DINAS: "tas", CUTI: "dokumen" };
const KET_STATUS: Record<StatusGuru, string> = { HADIR: "Di madrasah", IZIN: "Keperluan resmi", SAKIT: "Istirahat / medis", DINAS: "Tugas luar", CUTI: "Cuti disetujui" };

function Langkah({ nomor, judul, samping, children }: { nomor: number; judul: string; samping?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
        <p className="flex items-center gap-2.5 text-[13px] font-semibold text-slate-900"><span className="grid size-6 place-items-center rounded-full border border-slate-200 bg-white text-xs text-slate-600">{nomor}</span>{judul}</p>
        {samping}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">{children}</div>
    </div>
  );
}

function IkonBulat({ nama }: { nama: NamaIkon }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500"><Ikon nama={nama} className="size-5" /></span>;
}

export function FormAbsenGuru({
  penggunaId, tanggal: tanggalServer, zona, lokasiMadrasah,
}: {
  penggunaId: string; tanggal: string; zona: string; lokasiMadrasah: { lat: number; lng: number; radius: number } | null;
}) {
  const router = useRouter();
  const kamera = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<StatusGuru>("HADIR");
  const [lokasi, setLokasi] = useState<Lokasi | null>(null);
  const [galatLokasi, setGalatLokasi] = useState<string | null>(null);
  const [mencari, setMencari] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [keterangan, setKeterangan] = useState("");
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: "ok" | "galat" | "antre"; teks: string } | null>(null);
  const tanggal = useTanggalHariIni(zona) ?? tanggalServer;
  const antrean = useAntrean(penggunaId);
  const tertunda = antrean?.some((x) => !x.galat && x.url === "/api/absen-guru" && (x.body as { tanggal?: string }).tanggal === tanggal);

  function ambilLokasi() {
    if (!("geolocation" in navigator)) { setGalatLokasi("HP ini tidak mendukung GPS."); return; }
    setMencari(true);
    setLokasi(null);
    setGalatLokasi(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLokasi({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }); setMencari(false); },
      (e) => {
        setMencari(false);
        setGalatLokasi(e.code === e.PERMISSION_DENIED
          ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk aplikasi ini di pengaturan browser."
          : "Lokasi belum didapat. Pastikan GPS aktif lalu coba lagi.");
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  const jarak = lokasi && lokasiMadrasah ? jarakMeter(lokasi.lat, lokasi.lng, lokasiMadrasah.lat, lokasiMadrasah.lng) : null;
  const luarArea = jarak !== null && lokasiMadrasah !== null && !dalamRadiusAbsen(jarak, lokasiMadrasah.radius, lokasi?.akurasi);

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try { setFoto(await kecilkanFoto(f)); } catch (err) { setPesan({ jenis: "galat", teks: (err as Error).message }); }
  }

  async function kirim() {
    setPesan(null);
    if (status === "HADIR" && !lokasi) { setPesan({ jenis: "galat", teks: "Lokasi GPS belum didapat." }); return; }
    if (status === "HADIR" && luarArea) { setPesan({ jenis: "galat", teks: "Anda berada di luar area madrasah. Perbarui lokasi saat berada di area absen." }); return; }
    if (status === "HADIR" && !foto) { setPesan({ jenis: "galat", teks: "Ambil foto selfie dulu." }); return; }
    if (status !== "HADIR" && !keterangan.trim()) { setPesan({ jenis: "galat", teks: "Isi keterangan." }); return; }
    setProses(true);
    const body = {
      idKlien: idBaru(),
      tanggal,
      status,
      lat: status === "HADIR" ? lokasi?.lat : null,
      lng: status === "HADIR" ? lokasi?.lng : null,
      akurasi: status === "HADIR" ? lokasi?.akurasi : null,
      foto: status === "HADIR" ? foto : null,
      keterangan: keterangan.trim() || null,
      diisiDiPerangkat: new Date().toISOString(),
    };
    const hasil = await kirimAtauAntre(penggunaId, "/api/absen-guru", body, `Absen saya (${tanggal})`);
    setProses(false);
    if (hasil.status === "terkirim") {
      setPesan({ jenis: "ok", teks: "Absen tercatat." });
      router.refresh();
    } else if (hasil.status === "diantre") {
      setPesan({ jenis: "antre", teks: "Absen tersimpan di perangkat dan menunggu dikirim dari akun ini." });
    } else {
      setPesan({ jenis: "galat", teks: hasil.pesan });
    }
  }

  if (tertunda && pesan?.jenis !== "antre") {
    return <KartuPerhatian judul="Menunggu sinkronisasi" nada="kuning">Absen hari ini sudah tersimpan di HP dan menunggu dikirim.</KartuPerhatian>;
  }

  const siap = status === "HADIR" ? !!lokasi && !luarArea && !!foto : !!keterangan.trim();

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="space-y-5 p-5">
        <fieldset>
          <legend className="mb-3 flex w-full items-center justify-between text-sm font-semibold text-slate-900">Status kehadiran<span className="text-xs font-normal text-slate-400">Pilih sesuai kondisi hari ini</span></legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(Object.keys(LABEL_STATUS_GURU) as StatusGuru[]).map((s) => {
              const aktif = status === s;
              return (
                <button key={s} type="button" aria-pressed={aktif} onClick={() => { setStatus(s); if (s === "HADIR" && !lokasi && !mencari) ambilLokasi(); }}
                  className={`relative flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors ${aktif ? "border-utama-700 bg-utama-50/60 ring-1 ring-utama-700" : "border-slate-200 hover:border-slate-300"}`}>
                  <span className={`grid size-8 place-items-center rounded-lg ${aktif ? "bg-utama-700 text-white" : "bg-slate-100 text-slate-500"}`}><Ikon nama={IKON_STATUS[s]} className="size-4" /></span>
                  <span><span className="block text-[13px] font-semibold text-slate-900">{LABEL_STATUS_GURU[s]}</span><span className="block text-[11.5px] text-slate-500">{KET_STATUS[s]}</span></span>
                  {aktif && <span className="absolute top-3 right-3 size-2 rounded-full bg-emerald-500" />}
                </button>
              );
            })}
          </div>
        </fieldset>

        {status === "HADIR" ? (
          <>
            <Langkah nomor={1} judul="Verifikasi lokasi (GPS)" samping={lokasi && <span role="status" className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${luarArea || jarak === null ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>{jarak === null ? "Area belum diatur" : luarArea ? "Di luar area" : "Dalam area"}{jarak != null && ` (${jarak} m)`}</span>}>
              <IkonBulat nama="absen" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-slate-900">{mencari ? "Mencari lokasi GPS…" : lokasi ? "Lokasi didapat" : "Lokasi belum diambil"}</p>
                <p className="text-xs text-slate-500">{lokasi ? `Akurasi ±${lokasi.akurasi} m${jarak != null ? ` · jarak ke madrasah ±${jarak} m` : ""}` : "Diperlukan untuk memverifikasi jarak dari titik madrasah."}</p>
                {galatLokasi && <p className="mt-1 text-xs text-red-700">{galatLokasi}</p>}
              </div>
              <Tombol type="button" className="col-span-2 justify-self-start sm:col-span-1" varian={lokasi ? "garis" : "utama"} onClick={ambilLokasi} disabled={mencari}>{lokasi ? "Perbarui lokasi" : "Ambil lokasi sekarang"}</Tombol>
            </Langkah>
            <Langkah nomor={2} judul="Foto selfie verifikasi">
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="Pratinjau selfie" className="size-12 shrink-0 rounded-lg border border-slate-200 object-cover" />
              ) : <IkonBulat nama="kamera" />}
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-slate-900">{foto ? "Foto selfie siap" : "Foto selfie belum diambil"}</p>
                <p className="text-xs text-slate-500">Ambil foto langsung dari kamera HP.</p>
              </div>
              <Tombol type="button" className="col-span-2 justify-self-start sm:col-span-1" varian="garis" onClick={() => kamera.current?.click()}><Ikon nama="kamera" className="size-4" />{foto ? "Ambil ulang" : "Buka kamera"}</Tombol>
              <input ref={kamera} type="file" accept="image/*" capture="user" hidden onChange={pilihFoto} />
            </Langkah>
          </>
        ) : (
          <div>
            <label className="label" htmlFor="ket">Keterangan *</label>
            <textarea id="ket" className="masukan" rows={3} value={keterangan} onChange={(e) => setKeterangan(e.target.value)}
              placeholder={status === "DINAS" ? "Contoh: rapat KKM di Kemenag Konawe" : status === "CUTI" ? "Contoh: cuti disetujui kepala madrasah" : "Contoh: demam"} />
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-slate-200 px-5 py-4">
        {status === "HADIR" && (
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
            {[["Koordinat didapat", !!lokasi], ["Foto selfie diambil", !!foto]].map(([label, ok]) => (
              <li key={label as string} className={`flex items-center gap-1.5 ${ok ? "text-emerald-700" : "text-slate-400"}`}>
                <span className={`grid size-4 place-items-center rounded-full border ${ok ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300"}`}>{ok && <Ikon nama="centang" className="size-3" />}</span>{label}
              </li>
            ))}
          </ul>
        )}
        {pesan && (
          <p role="status" className={`rounded-lg px-3 py-2 text-sm ${
            pesan.jenis === "ok" ? "bg-utama-50 text-utama-900" : pesan.jenis === "antre" ? "bg-amber-100 text-amber-900" : "bg-red-50 text-red-700"
          }`}>{pesan.teks}</p>
        )}
        {pesan?.jenis !== "antre" && pesan?.jenis !== "ok" && (
          <Tombol type="button" className={`h-11 w-full ${siap ? "" : "opacity-60"}`} onClick={kirim} disabled={proses}>
            {proses ? "Mengirim…" : `Kirim absen ${LABEL_STATUS_GURU[status]}`}
          </Tombol>
        )}
      </div>
    </section>
  );
}
