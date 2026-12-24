import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { aturDariPengaturan, jpPertemuan, semesterDari, semesterDariKode } from "@/lib/jam-mengajar";
import { PENGATURAN } from "@/lib/menu";
import { tanggalLokal } from "@/lib/waktu";
import { simpanArea, simpanAturanAbsen, simpanIdentitas, simpanKuota } from "./aksi";
import { AreaAbsen } from "./area-absen";
import { JamPelajaran } from "./jam-pelajaran";
import { BarisAngka, KartuSimpan } from "./kartu";
import { IsianKuota } from "./kuota";
import { HariLibur } from "./libur";
import { KartuSemester } from "./semester";

export const metadata: Metadata = { title: "Pengaturan" };

const DUA_KOLOM = "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2";

async function MadrasahAbsensi() {
  const p = await db.pengaturan.findUnique({ where: { id: 1 } });
  return (
    <div className={DUA_KOLOM}>
      <div className="flex min-w-0 flex-col gap-5">
        <KartuSimpan aksi={simpanIdentitas} judul="Identitas madrasah" keterangan="Dipakai di kop laporan Excel, halaman absen, dan aplikasi HP.">
          <label className="block text-[13px] font-medium text-slate-700">Nama madrasah
            <input name="namaMadrasah" className="masukan mt-1" defaultValue={p?.namaMadrasah} maxLength={120} required /></label>
          <label className="block text-[13px] font-medium text-slate-700">Alamat
            <textarea name="alamat" className="masukan mt-1 min-h-[102px] sm:min-h-16" rows={2} maxLength={300} defaultValue={p?.alamat ?? ""} /></label>
        </KartuSimpan>
        <KartuSimpan aksi={simpanAturanAbsen} judul="Aturan absen" keterangan="Berlaku untuk absen pegawai dari web dan aplikasi HP." className="flex-1">
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-slate-700">Jika pegawai absen di luar area</legend>
            <div className="divide-y divide-slate-200 overflow-hidden rounded-[10px] border border-slate-200">
              {[
                { nilai: "terima", judul: "Terima dan beri tanda", ket: "Absen tetap tercatat sebagai “di luar area” supaya bisa diperiksa kepala madrasah." },
                { nilai: "tolak", judul: "Tolak", ket: "Pegawai tidak bisa absen hadir sebelum berada di dalam area." },
              ].map((o) => (
                <label key={o.nilai} className="flex cursor-pointer gap-3 px-3.5 py-3 has-[:checked]:bg-utama-50">
                  <input type="radio" name="luarArea" value={o.nilai} defaultChecked={(p?.tolakLuarRadius ?? false) === (o.nilai === "tolak")} className="mt-0.5 size-4 shrink-0 accent-utama-700" />
                  <span><span className="block text-[13.5px] font-semibold text-slate-900">{o.judul}</span><span className="block text-[12.5px] text-slate-500">{o.ket}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <BarisAngka id="batasHari" label="Batas kirim data offline" keterangan="Absen dan jurnal yang tersimpan di HP saat tidak ada sinyal." satuan="hari"
            min={1} max={10} defaultValue={Math.ceil((p?.batasSinkronJam ?? 72) / 24)} />
        </KartuSimpan>
      </div>
      <KartuSimpan aksi={simpanArea} judul="Area absen" keterangan="Pegawai dianggap hadir di madrasah jika berada di dalam lingkaran ini.">
        <AreaAbsen lat={p?.lat ?? null} lng={p?.lng ?? null} radius={p?.radiusMeter ?? 150} />
      </KartuSimpan>
    </div>
  );
}

async function JamSemester() {
  const [p, jam, jadwal] = await Promise.all([
    db.pengaturan.findUnique({ where: { id: 1 } }),
    db.jamPelajaran.findMany({ orderBy: { jamKe: "asc" }, select: { mulai: true, selesai: true } }),
    db.jadwal.findMany({ where: { guru: { aktif: true } }, select: { guruId: true, jamMulai: true, jamSelesai: true } }),
  ]);
  const atur = aturDariPengaturan(p);
  const berjalan = semesterDari(tanggalLokal(), atur);
  const tahun = berjalan.kode.slice(0, 4);
  const semester = ([["ganjil", "Semester ganjil", 1], ["genap", "Semester genap", 2]] as const).map(([kunci, label, n]) => {
    const s = semesterDariKode(`${tahun}-${n}`, atur)!;
    return { kunci, label, dari: s.dari, sampai: s.sampai, berjalan: s.kode === berjalan.kode };
  });
  const diatur = atur.ganjilMulai != null;
  const keterangan = !diatur ? "Memakai tanggal bawaan. Ubah jika kalender madrasah berbeda."
    : semester[0].dari === atur.ganjilMulai ? "Memakai tanggal yang diatur madrasah."
      : "Tanggal yang pernah diatur bukan untuk tahun ajaran ini, jadi dipakai tanggal bawaan.";
  const jpGuru = new Map<string, number>();
  for (const j of jadwal) jpGuru.set(j.guruId, (jpGuru.get(j.guruId) ?? 0) + jpPertemuan(j.jamMulai, j.jamSelesai));

  return (
    <div className={`${DUA_KOLOM} items-start`}>
      <JamPelajaran jam={jam} />
      <div className="flex min-w-0 flex-col gap-5">
        <KartuSemester semester={semester} diatur={diatur} keterangan={keterangan} />
        <KartuSimpan aksi={simpanKuota} judul="Kuota mengajar" keterangan="Jumlah jam yang diharapkan dari setiap guru per pekan.">
          <IsianKuota kuota={atur.kuota} jadwal={[...jpGuru.values()]} />
        </KartuSimpan>
      </div>
    </div>
  );
}

export default async function HalamanPengaturan({ searchParams }: PageProps<"/admin/pengaturan">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const bagian = sp.tab === "waktu" ? 1 : sp.tab === "libur" ? 2 : 0;
  return (
    <div className="min-w-0">
      <KepalaHalaman jejak={[{ label: "Sistem" }, { label: "Pengaturan" }]} judul={PENGATURAN.judul}
        keterangan="Data madrasah, aturan absen, waktu belajar, dan hari libur."
        tab={{ daftar: PENGATURAN.tab, aktif: PENGATURAN.tab[bagian].href }} />
      {bagian === 1 ? <JamSemester /> : bagian === 2 ? <HariLibur sp={sp} /> : <MadrasahAbsensi />}
    </div>
  );
}
