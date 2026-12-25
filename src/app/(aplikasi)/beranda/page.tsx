import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Ikon } from "@/components/ikon";
import { DeretKartuAngka, KartuAngka, KepalaHalaman, Lencana, Panel, PemilihTanggal, TautanTombol, TeksNada } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { berandaHarian } from "@/lib/data-beranda";
import { liburTanggal } from "@/lib/data-libur";
import { calonPengganti, penunjukanTanggal } from "@/lib/data-pengganti";
import { db } from "@/lib/db";
import { formatTanggal, keDbDate, tanggalLokal, validTanggal } from "@/lib/waktu";
import { DuaTampilan } from "./dua-tampilan";
import { PanelPengganti } from "./panel-pengganti";
import { BerandaLibur } from "./hari-libur";
import { persen } from "./rekap-kelas";

export const metadata: Metadata = { title: "Beranda" };

const titik = (jam: string) => jam.replace(":", ".");
const MAKS_NAMA = 4;

/** Satu jenis masalah dalam satu baris: apa, siapa saja, dan ke mana menindaklanjutinya. Isi yang punya tombol sendiri selalu tampil semua. */
function Tindakan({ nada, judul, daftar, href, aksi }: {
  nada: "merah" | "kuning" | "netral"; judul: string; daftar: { id: string; utama: string; rinci: string; tombol?: { teks: string; href: string } }[]; href?: string; aksi?: string;
}) {
  const bertombol = daftar.some((d) => d.tombol), lain = bertombol ? 0 : daftar.length - MAKS_NAMA;
  return (
    <li className="grid gap-x-6 gap-y-1.5 px-4 py-3.5 lg:grid-cols-[16rem_minmax(0,1fr)_auto] lg:items-baseline">
      <h3 className="flex items-center gap-2.5 text-[13.5px] font-semibold text-slate-900">
        <span className={`size-2 shrink-0 rounded-full ${nada === "merah" ? "bg-red-600" : nada === "kuning" ? "bg-amber-500" : "bg-slate-400"}`} />{judul}
      </h3>
      <div className={`min-w-0 pl-[18px] text-[13px] text-slate-600 lg:pl-0 ${href ? "" : "lg:col-span-2"}`}>
        <ul className={bertombol ? "space-y-2" : "flex flex-wrap gap-x-5 gap-y-1"}>
          {(lain > 0 ? daftar.slice(0, MAKS_NAMA) : daftar).map((d) => (
            <li key={d.id} className={bertombol ? "flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5" : ""}>
              <span><span className="font-medium text-slate-900">{d.utama}</span> <span className="text-xs text-slate-500">{d.rinci}</span></span>
              {d.tombol && <TautanTombol href={d.tombol.href} scroll={false} varian="garis" kecil aria-label={`${d.tombol.teks}: ${d.utama}`}>{d.tombol.teks}</TautanTombol>}
            </li>
          ))}
          {lain > 0 && <li className="text-xs leading-5 text-slate-500">dan {lain} lainnya</li>}
        </ul>
      </div>
      {href && <Link href={href} className="inline-flex min-h-6 items-center gap-1 pl-[18px] text-xs font-semibold text-utama-700 hover:underline lg:pl-0">{aksi}<Ikon nama="kanan" className="size-3.5" /></Link>}
    </li>
  );
}

async function langkahPersiapan() {
  const [guru, siswa, kelas, jadwal, jam, pengaturan, kelasTanpaWali] = await Promise.all([
    db.pengguna.count({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } } }),
    db.siswa.count({ where: { aktif: true } }),
    db.kelas.count(),
    db.jadwal.count(),
    db.jamPelajaran.count(),
    db.pengaturan.findUnique({ where: { id: 1 }, select: { lat: true } }),
    db.kelas.count({ where: { waliKelasId: null } }),
  ]);
  return [
    { selesai: pengaturan?.lat != null, teks: "Atur titik lokasi madrasah untuk absen GPS", href: "/admin/pengaturan" },
    { selesai: jam > 0, teks: "Atur jam pelajaran", href: "/admin/pengaturan?tab=waktu" },
    { selesai: guru > 1, teks: "Tambahkan akun guru", href: "/admin/pengguna" },
    { selesai: kelasTanpaWali === 0 && kelas > 0, teks: "Tetapkan wali kelas untuk setiap kelas", href: "/admin/kelas" },
    { selesai: siswa > 0, teks: "Masukkan data siswa", href: "/admin/siswa" },
    { selesai: jadwal > 0, teks: "Isi jadwal pelajaran", href: "/admin/jadwal" },
  ];
}

export default async function HalamanBeranda({ searchParams }: PageProps<"/beranda">) {
  const u = await wajibLogin(["ADMIN", "KEPALA"]);
  const operator = u.peran === "ADMIN";
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const tanggal = validTanggal(sp.tanggal) && sp.tanggal <= hariIni ? sp.tanggal : hariIni;
  const kini = tanggal === hariIni;
  const [b, persiapan, absenHariIni, libur] = await Promise.all([
    berandaHarian(tanggal),
    operator ? langkahPersiapan() : [],
    kini ? db.absensiGuru.findUnique({ where: { penggunaId_tanggal: { penggunaId: u.id, tanggal: keDbDate(hariIni) } }, select: { id: true } }) : null,
    liburTanggal(tanggal),
  ]);
  const { angka: a, tindakan: t } = b;
  const bolehTunjuk = operator && kini;
  const pelajaran = bolehTunjuk && typeof sp.ganti === "string" ? await calonPengganti(sp.ganti, hariIni) : null;
  const ditunjuk = pelajaran && t.ditunjuk.some((j) => j.id === pelajaran.id) ? (await penunjukanTanggal(hariIni)).get(pelajaran.id) : undefined;
  const belumSiap = persiapan.filter((p) => !p.selesai);

  const urlPegawai = `/kepala/guru?tanggal=${tanggal}`;
  const urlJurnal = `/kepala/jurnal?tanggal=${tanggal}`;
  const keadaan = libur ? null : !b.blok.length ? "Tidak ada jadwal pelajaran"
    : !b.sekarang ? null
    : b.blokKini ? `Jam ke-${b.blokKini.jamMulai} sedang berlangsung`
    : b.sekarang < b.blok[0].mulai ? `Pelajaran mulai pukul ${titik(b.blok[0].mulai)}`
    : b.sekarang >= b.blok.at(-1)!.selesai ? "Pelajaran sudah selesai"
    : b.istirahatKini ? `Istirahat sampai pukul ${titik(b.istirahatKini.selesai)}` : null;

  const adaTindakan = t.tanpaPengganti.length + t.ditunjuk.length + t.belumAbsen.length + t.belumJurnal.length + t.luarArea.length + t.gantiSaatHadir.length > 0;
  const tombolPeriksa = !operator && a.belumDiperiksa > 0;

  return (
    <div className="space-y-5">
      <KepalaHalaman judul="Beranda" samping={keadaan && <Lencana nada={b.blokKini ? "hijau" : "netral"}>{keadaan}</Lencana>}
        keterangan={<>{formatTanggal(tanggal)}{b.sekarang && `, pukul ${titik(b.sekarang)} WITA`}</>}
        aksi={<>
          <Suspense><PemilihTanggal nilai={tanggal} maks={hariIni} hariIni={hariIni} /></Suspense>
          {kini && <TautanTombol href="/guru/absen" varian="garis">{absenHariIni ? "Sudah absen" : "Absen saya"}{absenHariIni && <Ikon nama="centang" className="size-4" />}</TautanTombol>}
          {tombolPeriksa
            ? <TautanTombol href={`${urlJurnal}&status=belum`}><Ikon nama="centang" className="size-4" />Periksa {a.belumDiperiksa} jurnal</TautanTombol>
            : operator && !libur && <TautanTombol href={`${urlPegawai}&status=belum`}><Ikon nama="tambah" className="size-4" />Catat izin pegawai</TautanTombol>}
        </>} />

      {belumSiap.length > 0 && (
        <Panel judul="Persiapan aplikasi" keterangan={`${persiapan.length - belumSiap.length} dari ${persiapan.length} langkah selesai`} className="border-amber-300">
          <ul className="flex flex-wrap gap-2">
            {belumSiap.map((p) => <li key={p.teks}><TautanTombol href={p.href} varian="garis" kecil>{p.teks}<Ikon nama="kanan" className="size-3.5" /></TautanTombol></li>)}
          </ul>
        </Panel>
      )}

      {libur && <BerandaLibur libur={libur} tanggal={tanggal} kini={kini} hadir={a.hadir} operator={operator} />}

      {/* Saat libur angka harian hanya tampil bila ada jurnal yang terlanjur diisi */}
      {(!libur || a.jurnal > 0) && <>
      <DeretKartuAngka>
        <KartuAngka label="Pegawai hadir" nilai={a.hadir} penyebut={a.pegawai}
          progres={[{ nilai: persen(a.hadir, a.pegawai), nada: "hijau" }, { nilai: persen(a.tidakMasuk, a.pegawai), nada: "biru" }]}
          keterangan={<>{a.tidakMasuk} izin, sakit, dinas, atau cuti{!libur && `; ${a.belumAbsen} ${kini ? "belum" : "tidak"} absen`}</>} />
        <KartuAngka label="Jurnal terisi" nilai={a.jadwalSelesai ? a.terisiSelesai : "–"} penyebut={a.jadwalSelesai || undefined}
          progres={[{ nilai: persen(a.terisiSelesai, a.jadwalSelesai), nada: "hijau" }]}
          keterangan={!a.jadwalTotal ? "Tidak ada jadwal" : !a.jadwalSelesai ? `Belum ada pelajaran yang selesai dari ${a.jadwalTotal} jadwal`
            : a.jadwalSelesai < a.jadwalTotal ? `Dari pelajaran yang sudah selesai; ${a.jadwalTotal - a.jadwalSelesai} lagi belum selesai`
            : a.terisiSelesai < a.jadwalSelesai ? <TeksNada nada="merah">{a.jadwalSelesai - a.terisiSelesai} belum diisi</TeksNada> : "Semua pelajaran sudah diisi"} />
        <KartuAngka label="Siswa tidak hadir" nilai={a.jurnal ? a.siswaTidakHadir : "–"} penyebut={a.jurnal ? a.siswaTotal : undefined}
          progres={[{ nilai: persen(a.sakit, a.siswaTotal), nada: "biru" }, { nilai: persen(a.izin, a.siswaTotal), nada: "kuning" }, { nilai: persen(a.alpa, a.siswaTotal), nada: "merah" }]}
          keterangan={a.jurnal ? `${a.sakit} sakit, ${a.izin} izin, ${a.alpa} alpa` : "Belum ada jurnal yang diisi"} />
        <KartuAngka label="Jurnal diperiksa" nilai={a.jurnal ? a.jurnal - a.belumDiperiksa : "–"} penyebut={a.jurnal || undefined}
          progres={[{ nilai: persen(a.jurnal - a.belumDiperiksa, a.jurnal), nada: "hijau" }]}
          keterangan={!a.jurnal ? "Belum ada jurnal yang diisi" : a.belumDiperiksa
            ? <Link href={`${urlJurnal}&status=belum`} className="font-semibold text-utama-700 hover:underline">{a.belumDiperiksa} menunggu kepala madrasah</Link> : "Semua sudah diperiksa"} />
      </DeretKartuAngka>

      <Panel judul="Perlu tindakan" tanpaPadding>
        {!adaTindakan
          ? <p className="flex items-center gap-2 px-4 py-3.5 text-[13px] text-slate-500"><Ikon nama="centang" className="size-4 text-emerald-600" />Tidak ada yang perlu ditindaklanjuti{kini ? " saat ini" : " pada tanggal ini"}.</p>
          : <ul className="divide-y divide-slate-100">
              {t.tanpaPengganti.length > 0 && <Tindakan nada="merah" judul={`${t.tanpaPengganti.length} pelajaran tanpa guru`}
                daftar={t.tanpaPengganti.map((j) => ({ id: j.id, utama: `${j.kelas} ${j.jam}`, rinci: `${j.mapel}, ${j.guru} ${j.alasan}${kini && j.lewat ? ", jamnya sudah lewat" : ""}`,
                  tombol: bolehTunjuk && !j.lewat ? { teks: "Pilih pengganti", href: `/beranda?ganti=${j.id}` } : undefined }))}
                {...(!bolehTunjuk && { href: urlPegawai + "&status=tidak-masuk", aksi: "Lihat yang tidak masuk" })} />}
              {t.ditunjuk.length > 0 && <Tindakan nada="netral" judul={`${t.ditunjuk.length} pengganti sudah ditunjuk`}
                daftar={t.ditunjuk.map((j) => ({ id: j.id, utama: `${j.kelas} ${j.jam}`, rinci: `${j.pengganti} menggantikan ${j.guru}, jurnal belum diisi`,
                  tombol: bolehTunjuk ? { teks: "Lihat", href: `/beranda?ganti=${j.id}` } : undefined }))} />}
              {t.belumAbsen.length > 0 && <Tindakan nada="kuning" judul={kini ? `${t.belumAbsen.length} guru belum absen` : `${t.belumAbsen.length} guru tidak absen`}
                daftar={t.belumAbsen.map((g) => ({ id: g.id, utama: g.nama, rinci: `mengajar mulai ${titik(g.mulai)}` }))}
                href={urlPegawai + "&status=belum"} aksi={operator ? "Catat izin atau sakit" : "Lihat kehadiran"} />}
              {t.belumJurnal.length > 0 && <Tindakan nada="kuning" judul={`${t.belumJurnal.length} jurnal belum diisi`}
                daftar={t.belumJurnal.map((j) => ({ id: j.id, utama: j.guru, rinci: `${j.kelas}, ${j.mapel}, ${j.jam}` }))}
                href={`${urlJurnal}&status=kosong`} aksi="Lihat jurnal" />}
              {t.gantiSaatHadir.length > 0 && <Tindakan nada="kuning" judul={`${t.gantiSaatHadir.length} pengganti, gurunya hadir`}
                daftar={t.gantiSaatHadir.map((j) => ({ id: j.id, utama: `${j.kelas} ${j.jam}`, rinci: `diisi ${j.pengganti}, padahal ${j.guru} absen hadir` }))}
                href={`${urlJurnal}&status=pengganti`} aksi="Periksa jurnalnya" />}
              {t.luarArea.length > 0 && <Tindakan nada="kuning" judul={`${t.luarArea.length} absen di luar area`}
                daftar={t.luarArea.map((g) => ({ id: g.id, utama: g.nama, rinci: g.keterangan ?? "tanpa keterangan" }))}
                href={urlPegawai + "&status=luar"} aksi="Periksa lokasinya" />}
            </ul>}
      </Panel>

      {pelajaran && <PanelPengganti p={pelajaran} ditunjuk={ditunjuk} />}
      <DuaTampilan key={tanggal} blok={b.blok} istirahat={b.istirahat} papan={b.papan} perKelas={b.perKelas} bolehTunjuk={bolehTunjuk} />
      </>}
    </div>
  );
}
