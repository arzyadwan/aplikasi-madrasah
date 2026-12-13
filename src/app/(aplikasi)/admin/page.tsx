import { DeretKartuAngka, KartuAngka, KepalaHalaman, Lencana, Panel, TautanTombol } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { cloneElement, isValidElement } from "react";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { berandaOperator } from "@/lib/data-beranda";
import { formatTanggal, tanggalLokal } from "@/lib/waktu";
import { PapanJadwal } from "@/components/papan-jadwal";
import { Ikon } from "@/components/ikon";

export const metadata: Metadata = { title: "Beranda Operator" };

const titik = (jam: string) => jam.replace(":", ".");

const NADA_KELOMPOK = {
  merah: { teks: "text-red-600", titik: "bg-red-500" },
  kuning: { teks: "text-amber-700", titik: "bg-amber-500" },
  netral: { teks: "text-slate-500", titik: "bg-slate-400" },
} as const;

function ItemTindakan({ judul, keterangan, status, href, aksi, nada, polos = false, terkendali = false, kelompok, nadaKelompok = "netral" }: {
  judul: string;
  keterangan: React.ReactNode;
  status?: string;
  href: string;
  aksi: string;
  nada: "merah" | "kuning" | "netral";
  polos?: boolean;
  terkendali?: boolean;
  kelompok?: string;
  nadaKelompok?: "merah" | "kuning" | "netral";
}) {
  const warna = nada === "merah"
    ? "text-red-600"
    : nada === "kuning" ? "text-amber-700" : "text-slate-500";
  return (
    <article className={`flex h-full flex-col rounded-lg border p-3 ${polos ? "border-slate-200 bg-white" : nada === "merah" ? "border-red-200 bg-red-50/60" : "border-amber-200 bg-amber-50/60"}`}>
      {kelompok && <p className={`mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wide uppercase ${NADA_KELOMPOK[nadaKelompok].teks}`}>
        <span className={`size-1.5 rounded-full ${NADA_KELOMPOK[nadaKelompok].titik}`} />{kelompok}</p>}
      <h4 className="text-[13px] font-semibold text-slate-900">{judul}</h4>
      <p className={`text-xs ${polos ? "text-slate-500" : "text-slate-600"}`}>{keterangan}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        {status && <span className={`text-[11.5px] ${warna}`}>{status}</span>}
        {terkendali && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">✓ Terkendali</span>}
        <Link href={href} className="ml-auto text-xs font-semibold text-utama-700">{aksi} →</Link>
      </div>
    </article>
  );
}

export default async function BerandaAdmin() {
  await wajibLogin(["ADMIN"]);
  const tanggal = tanggalLokal();
  const [b, jumlah] = await Promise.all([
    berandaOperator(tanggal),
    Promise.all([
      db.pengguna.count({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } } }),
      db.siswa.count({ where: { aktif: true } }),
      db.kelas.count(),
      db.jadwal.count(),
      db.jamPelajaran.count(),
      db.pengaturan.findUnique({ where: { id: 1 }, select: { lat: true } }),
      db.kelas.count({ where: { waliKelasId: null } }),
    ]),
  ]);
  const [guru, siswa, kelas, jadwal, jam, pengaturan, kelasTanpaWali] = jumlah;

  const persiapan = [
    { selesai: pengaturan?.lat != null, teks: "Atur titik lokasi madrasah untuk absen GPS guru", href: "/admin/pengaturan" },
    { selesai: jam > 0, teks: "Atur jam pelajaran", href: "/admin/pengaturan" },
    { selesai: guru > 1, teks: "Tambahkan akun guru", href: "/admin/pengguna" },
    { selesai: kelasTanpaWali === 0 && kelas > 0, teks: "Tetapkan wali kelas untuk setiap kelas", href: "/admin/kelas" },
    { selesai: siswa > 0, teks: "Masukkan data siswa", href: "/admin/siswa" },
    { selesai: jadwal > 0, teks: "Isi jadwal pelajaran", href: "/admin/jadwal" },
  ];

  const { angka: a, tindakan: t } = b;
  const keteranganWaktu = b.blokKini
    ? `Jam ke-${b.blokKini.jamMulai} sedang berlangsung`
    : b.blok.length === 0 ? "Tidak ada jadwal hari ini"
    : b.sekarang && b.sekarang < b.blok[0].mulai ? `Pelajaran mulai pukul ${titik(b.blok[0].mulai)}`
    : b.sekarang && b.sekarang >= b.blok.at(-1)!.selesai ? "Pelajaran hari ini sudah selesai" : "Waktu istirahat";

  const mendesak: React.ReactNode[] = [], verifikasi: React.ReactNode[] = [], info: React.ReactNode[] = [];
  for (const g of t.belumAbsenBerjadwal.slice(0, 3)) mendesak.push(
    <ItemTindakan key={`ba-${g.nama}`} nada="merah" judul={`${g.nama} belum absen pagi`}
      keterangan={`Mengajar ${g.kelas.join(", ")}`} status="Belum absen" href="/kepala/guru" aksi="Buka kehadiran guru" />);
  if (t.belumAbsenBerjadwal.length > 3) mendesak.push(
    <ItemTindakan key="ba-lain" nada="merah" judul={`${t.belumAbsenBerjadwal.length - 3} guru lain belum absen`}
      keterangan="Semuanya punya jadwal hari ini" status="Belum absen" href="/kepala/guru" aksi="Lihat semua" />);
  for (const g of t.luarArea) verifikasi.push(
    <ItemTindakan key={`la-${g.nama}`} nada="kuning" judul={`${g.nama} absen di luar area`}
      keterangan={g.keterangan ? `Keterangan: ${g.keterangan}` : "Lokasi di luar radius madrasah"}
      status="Perlu verifikasi" href="/kepala/guru" aksi="Buka kehadiran guru" />);
  if (t.tidakMasuk.length) (t.kelasTanpaPengganti ? mendesak : info).push(
    <ItemTindakan key="tm" nada={t.kelasTanpaPengganti ? "kuning" : "netral"} polos={!t.kelasTanpaPengganti}
      judul={`${t.tidakMasuk.length} guru tidak masuk`}
      keterangan={`${t.tidakMasuk.map((g) => `${g.panggilan} ${g.status}`).join(", ")}. ${t.kelasTanpaPengganti ? `${t.kelasTanpaPengganti} kelas belum ada pengganti.` : "Kelas yang sudah berjalan sudah ada pengganti."}`}
      status={t.kelasTanpaPengganti ? "Perlu pengganti" : undefined} terkendali={!t.kelasTanpaPengganti}
      href={t.kelasTanpaPengganti ? "/guru/pengganti" : "/kepala"} aksi={t.kelasTanpaPengganti ? "Atur guru pengganti" : "Lihat pantauan"} />);
  if (t.terlambat) mendesak.push(
    <ItemTindakan key="tl" nada="merah" judul={`${t.terlambat} jurnal belum diisi`}
      keterangan="Jam pelajarannya sudah selesai" status="Belum diisi" href="/kepala" aksi="Lihat di pantauan" />);
  if (t.belumDiperiksa) info.push(
    <ItemTindakan key="bd" nada="netral" polos judul={`${t.belumDiperiksa} jurnal menunggu diperiksa`}
      keterangan="Kepala madrasah belum memeriksa jurnal hari ini"
      href="/kepala/jurnal" aksi="Buka jurnal" />);

  const kelompok: { judul: string; item: React.ReactNode[]; nada: "merah" | "kuning" | "netral" }[] = [
    { judul: "Mendesak", item: mendesak, nada: "merah" },
    { judul: "Perlu verifikasi", item: verifikasi, nada: "kuning" },
    { judul: "Info & menunggu", item: info, nada: "netral" },
  ];
  const jumlahTindakan = mendesak.length + verifikasi.length + info.length;

  return (
    <div className="space-y-5">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Beranda" }]} judul="Beranda"
        keterangan={<>{formatTanggal(tanggal)} · <Lencana nada={b.blokKini ? "hijau" : "netral"}>{keteranganWaktu}</Lencana> {b.sekarang && `· ${titik(b.sekarang)} WITA`}</>}
        aksi={<>
          <TautanTombol varian="garis" href="/kepala/jurnal">Lihat jurnal</TautanTombol>
          <TautanTombol href="/laporan"><Ikon nama="laporan" className="size-4" />Unduh laporan</TautanTombol>
        </>} />

      {persiapan.some((p) => !p.selesai) && (
        <Panel judul="Persiapan aplikasi" className="border-amber-300">
          <ul className="space-y-1 text-sm">
            {persiapan.map((p) => (
              <li key={p.teks} className="flex items-center gap-2">
                <span className={p.selesai ? "text-utama-600" : "text-amber-600"}>{p.selesai ? "✓" : "○"}</span>
                {p.selesai ? <span className="text-slate-500 line-through">{p.teks}</span> : <Link href={p.href} className="underline">{p.teks}</Link>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <DeretKartuAngka>
        {[
          { judul: "Guru hadir", nilai: a.hadir, total: a.guruTotal, ket: <>{a.tidakMasuk} izin, sakit, atau dinas · <span className={a.belumAbsen > 0 ? "text-red-600" : undefined}>{a.belumAbsen} belum absen</span></>, nada: "hijau" as const },
          { judul: "Jurnal terisi", nilai: a.terisiSelesai, total: a.jadwalSelesai, ket: a.jadwalSelesai === 0
            ? <>Belum ada jam pelajaran yang selesai{b.blok[0] && ` · jam 1 selesai pukul ${titik(b.blok[0].selesai)}`}</>
            : "Dari jam pelajaran yang sudah selesai", nada: "hijau" as const },
          { judul: "Siswa tidak hadir", nilai: a.siswaTidakHadir, total: a.siswaTotal, ket: "Menurut jurnal hari ini", nada: "netral" as const },
          { judul: "Menunggu periksa", nilai: a.belumDiperiksa, total: a.jadwalTotal, ket: "Jurnal yang belum diperiksa kepala madrasah", nada: "netral" as const },
        ].map(({ judul, nilai, total, ket, nada }) => {
          const persen = total ? 100 * nilai / total : null;
          return (
            <KartuAngka key={judul} label={judul}
              nilai={judul === "Jurnal terisi" && a.jadwalSelesai === 0 ? "–" : nilai}
              penyebut={judul === "Jurnal terisi" && a.jadwalSelesai === 0 ? undefined : total}
              keterangan={ket}
              lencana={judul === "Jurnal terisi" && a.jadwalSelesai > 0 && persen !== null ? { teks: `${persen.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`, nada } : undefined}
              sudut={judul !== "Jurnal terisi" && persen !== null
                  ? <span className="text-xs font-normal text-slate-400">{persen.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</span>
                  : undefined}
              progres={judul === "Jurnal terisi" && a.jadwalSelesai === 0 ? undefined : [{ nilai: persen ?? 0, nada }]} />
          );
        })}
      </DeretKartuAngka>

      <Panel judul="Perlu tindakan" jumlah={jumlahTindakan} tanpaPadding aksi={<span className="text-xs text-slate-400">Prioritas hari ini</span>}>
          {jumlahTindakan === 0
            ? <div className="flex items-center gap-2 px-4 py-3.5 text-[13px] text-slate-500"><Ikon nama="centang" className="size-4 text-emerald-600" />Tidak ada yang perlu ditindaklanjuti saat ini.</div>
            : <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                {kelompok.flatMap((g) => g.item.map((item) => isValidElement<{ kelompok?: string; nadaKelompok?: string }>(item)
                  ? cloneElement(item, { kelompok: g.judul, nadaKelompok: g.nada })
                  : item))}
              </div>}
      </Panel>

      <PapanJadwal blok={b.blok} papan={b.papan} />
    </div>
  );
}
