import type { Metadata } from "next";
import Link from "next/link";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { berandaOperator, type Sel } from "@/lib/data-beranda";
import { formatTanggal, tanggalLokal } from "@/lib/waktu";
import { Ikon, type NamaIkon } from "@/components/ikon";

export const metadata: Metadata = { title: "Beranda Operator" };

const titik = (jam: string) => jam.replace(":", ".");

const GAYA_SEL: Record<Sel["status"], { kotak: string; status: string; titik: string }> = {
  terisi: { kotak: "border-slate-200 bg-white", status: "text-slate-500", titik: "bg-utama-600" },
  pengganti: { kotak: "border-amber-300/60 bg-amber-50", status: "text-amber-800", titik: "bg-amber-500" },
  berlangsung: { kotak: "border-utama-600 border-[1.5px] bg-white", status: "font-medium text-utama-700", titik: "bg-utama-600" },
  "belum-absen": { kotak: "border-red-300 border-[1.5px] bg-white", status: "font-medium text-red-700", titik: "bg-red-600" },
  "tanpa-guru": { kotak: "border-red-300 border-[1.5px] bg-red-50/60", status: "font-medium text-red-700", titik: "bg-red-600" },
  terlambat: { kotak: "border-red-200 border-dashed bg-white", status: "font-medium text-red-700", titik: "bg-red-600" },
  nanti: { kotak: "border-slate-300 border-dashed bg-transparent", status: "", titik: "" },
};

function SelJadwal({ sel }: { sel: Sel | null }) {
  if (!sel) return <div className="flex min-h-16 items-center justify-center rounded-[10px] text-xs text-slate-400">–</div>;
  const g = GAYA_SEL[sel.status];
  const teks = sel.keterangan ?? (sel.tidakHadir ? `${sel.tidakHadir} tidak hadir` : "Hadir semua");
  const redup = sel.status === "nanti";
  return (
    <div className={`flex min-h-16 flex-col gap-0.5 rounded-[10px] border px-2.5 py-2 ${g.kotak}`}>
      <p className={`truncate text-[13px] font-semibold ${redup ? "text-slate-500" : "text-slate-900"}`}>{sel.mapel}</p>
      <p className={`truncate text-xs ${redup ? "text-slate-500" : "text-slate-600"}`}>{sel.guru}</p>
      {!redup && (
        <p className={`mt-auto flex items-center gap-1.5 truncate text-xs tabular-nums ${g.status}`}>
          <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${g.titik}`} />{teks}
        </p>
      )}
    </div>
  );
}

function Tindakan({ ikon, nada, judul, isi, tautan }: {
  ikon: NamaIkon; nada: "merah" | "kuning" | "netral"; judul: string; isi: string; tautan?: { href: string; label: string };
}) {
  const warna = { merah: "bg-red-50 text-red-700", kuning: "bg-amber-50 text-amber-800", netral: "bg-slate-100 text-slate-600" }[nada];
  return (
    <li className="flex gap-3 px-3 py-3">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${warna}`}><Ikon nama={ikon} className="h-[17px] w-[17px]" /></span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-slate-900">{judul}</p>
        <p className="mt-0.5 text-xs text-slate-600">{isi}</p>
        {tautan && <Link href={tautan.href} className="mt-1.5 inline-block text-xs font-medium text-utama-700 hover:underline">{tautan.label}</Link>}
      </div>
    </li>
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
  const [hari, ...sisaTanggal] = formatTanggal(tanggal).replace(/ \d{4}$/, "").split(" ");
  const keteranganWaktu = b.blokKini
    ? `Jam ke-${b.blokKini.jamMulai} sedang berlangsung`
    : b.blok.length === 0 ? "Tidak ada jadwal hari ini"
    : b.sekarang && b.sekarang < b.blok[0].mulai ? `Pelajaran mulai pukul ${titik(b.blok[0].mulai)}`
    : b.sekarang && b.sekarang >= b.blok.at(-1)!.selesai ? "Pelajaran hari ini sudah selesai" : "Waktu istirahat";

  const daftarTindakan: React.ReactNode[] = [];
  for (const g of t.belumAbsenBerjadwal.slice(0, 3)) daftarTindakan.push(
    <Tindakan key={`ba-${g.nama}`} ikon="peringatan" nada="merah" judul={`${g.nama} belum absen pagi`} isi={`Mengajar ${g.kelas.join(", ")}`}
      tautan={{ href: "/kepala/guru", label: "Buka kehadiran guru" }} />);
  if (t.belumAbsenBerjadwal.length > 3) daftarTindakan.push(
    <Tindakan key="ba-lain" ikon="peringatan" nada="merah" judul={`${t.belumAbsenBerjadwal.length - 3} guru lain belum absen`} isi="Semuanya punya jadwal hari ini"
      tautan={{ href: "/kepala/guru", label: "Lihat semua" }} />);
  for (const g of t.luarArea) daftarTindakan.push(
    <Tindakan key={`la-${g.nama}`} ikon="absen" nada="kuning" judul={`${g.nama} absen di luar area`} isi={g.keterangan ? `Keterangan: ${g.keterangan}` : "Lokasi di luar radius madrasah"}
      tautan={{ href: "/kepala/guru", label: "Buka kehadiran guru" }} />);
  if (t.tidakMasuk.length) daftarTindakan.push(
    <Tindakan key="tm" ikon="daftar" nada={t.kelasTanpaPengganti ? "kuning" : "netral"} judul={`${t.tidakMasuk.length} guru tidak masuk`}
      isi={`${t.tidakMasuk.map((g) => `${g.panggilan} ${g.status}`).join(", ")}. ${t.kelasTanpaPengganti ? `${t.kelasTanpaPengganti} kelas belum ada pengganti.` : "Kelas yang sudah berjalan sudah ada pengganti."}`}
      tautan={t.kelasTanpaPengganti ? { href: "/guru/pengganti", label: "Atur guru pengganti" } : undefined} />);
  if (t.terlambat) daftarTindakan.push(
    <Tindakan key="tl" ikon="jurnal" nada="kuning" judul={`${t.terlambat} jurnal belum diisi`} isi="Jam pelajarannya sudah selesai" tautan={{ href: "/kepala", label: "Lihat di pantauan" }} />);
  if (t.belumDiperiksa) daftarTindakan.push(
    <Tindakan key="bd" ikon="centang" nada="netral" judul={`${t.belumDiperiksa} jurnal menunggu diperiksa`} isi="Kepala madrasah belum memeriksa jurnal hari ini"
      tautan={{ href: "/kepala/jurnal", label: "Buka jurnal" }} />);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">{hari} {sisaTanggal.join(" ")}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
            {b.blokKini && <span className="h-2 w-2 rounded-full bg-utama-600 ring-[3px] ring-utama-100" />}
            <span className={b.blokKini ? "font-medium text-utama-700" : ""}>{keteranganWaktu}</span>
            {b.sekarang && <span className="tabular-nums">· {titik(b.sekarang)} WITA</span>}
          </p>
        </div>
        <Link href="/kepala/jurnal" className="tombol-garis">Lihat jurnal</Link>
        <Link href="/laporan" className="tombol">Unduh laporan</Link>
      </div>

      {persiapan.some((p) => !p.selesai) && (
        <section className="kartu border-amber-300 bg-amber-50">
          <h2 className="mb-2 font-semibold">Persiapan aplikasi</h2>
          <ul className="space-y-1 text-sm">
            {persiapan.map((p) => (
              <li key={p.teks} className="flex items-center gap-2">
                <span className={p.selesai ? "text-utama-600" : "text-amber-600"}>{p.selesai ? "✓" : "○"}</span>
                {p.selesai ? <span className="text-slate-500 line-through">{p.teks}</span> : <Link href={p.href} className="underline">{p.teks}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="grid grid-cols-2 overflow-hidden rounded-[14px] border border-slate-200/80 bg-white lg:grid-cols-4">
        {[
          { judul: "Guru hadir", nilai: a.hadir, dari: a.guruTotal, ket: a.belumAbsen ? `${a.belumAbsen} belum absen pagi` : `${a.tidakMasuk} izin, sakit, atau dinas`, awas: a.belumAbsen > 0 },
          { judul: "Jurnal terisi", nilai: a.terisiSelesai, dari: a.jadwalSelesai, ket: a.jadwalSelesai ? "dari jam yang sudah selesai" : `${a.jadwalTotal} jam terjadwal hari ini`, awas: a.terisiSelesai < a.jadwalSelesai },
          { judul: "Siswa tidak hadir", nilai: a.siswaTidakHadir, ket: `dari ${a.siswaTotal} siswa, menurut jurnal hari ini` },
          { judul: "Belum diperiksa kepala", nilai: a.belumDiperiksa, ket: "jurnal hari ini" },
        ].map((x, i) => (
          <div key={x.judul} className={`px-5 py-4 ${i % 2 ? "border-l" : ""} ${i >= 2 ? "border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""} border-slate-200/80`}>
            <dt className="text-[13px] text-slate-600">{x.judul}</dt>
            <dd className="my-0.5 text-[26px] font-semibold tracking-tight text-slate-900 tabular-nums">
              {x.nilai}{x.dari != null && <span className="ml-1 text-[15px] font-medium tracking-normal text-slate-500">dari {x.dari}</span>}
            </dd>
            <dd className={`text-xs ${x.awas ? "text-amber-700" : "text-slate-500"}`}>{x.ket}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="overflow-hidden rounded-[14px] border border-slate-200/80 bg-white">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2 px-5 pt-4 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Papan jadwal hari ini</h2>
            <p className="text-xs text-slate-500">{b.papan.length} kelas · {b.blok.length} blok</p>
            <div className="ml-auto flex gap-3.5 text-xs text-slate-600">
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-utama-600" />Terisi</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-amber-500" />Pengganti</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-red-600" />Perlu dicek</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] border border-dashed border-slate-500" />Nanti</span>
            </div>
          </div>
          {b.blok.length === 0 ? (
            <p className="border-t border-slate-200/80 px-5 py-6 text-sm text-slate-500">Tidak ada jadwal pelajaran hari ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className="w-[104px] border-y border-slate-200/80 bg-slate-50/70 py-2 pr-2.5 pl-5 text-left text-xs font-medium text-slate-600">Kelas</th>
                    {b.blok.map((k) => (
                      <th key={k.jamMulai} className={`border-y border-slate-200/80 px-2.5 py-2 text-left text-xs font-medium tabular-nums ${k.kini ? "bg-utama-50 text-utama-700" : "bg-slate-50/70 text-slate-600"}`}>
                        <span className={`block text-[13px] font-semibold ${k.kini ? "text-utama-900" : "text-slate-900"}`}>Jam {k.jamMulai}–{k.jamSelesai}{k.kini ? " · sekarang" : ""}</span>
                        {titik(k.mulai)}–{titik(k.selesai)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.papan.map((k, i) => (
                    <tr key={k.id}>
                      <td className={`py-3.5 pr-2.5 pl-5 align-top ${i < b.papan.length - 1 ? "border-b border-slate-200/80" : ""}`}>
                        <p className="text-[15px] font-semibold text-slate-900">{k.nama}</p>
                        <p className="text-xs text-slate-500 tabular-nums">{k.siswa} siswa</p>
                      </td>
                      {k.sel.map((s, j) => (
                        <td key={j} className={`p-1.5 align-top ${i < b.papan.length - 1 ? "border-b border-slate-200/80" : ""} ${b.blok[j].kini ? "bg-utama-50/40" : ""}`}>
                          <SelJadwal sel={s} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-[14px] border border-slate-200/80 bg-white">
          <div className="flex items-baseline gap-2 px-5 pt-4 pb-1">
            <h2 className="text-base font-semibold text-slate-900">Perlu tindakan</h2>
            {daftarTindakan.length > 0 && <span className="text-xs text-slate-500 tabular-nums">{daftarTindakan.length}</span>}
          </div>
          {daftarTindakan.length === 0
            ? <p className="px-5 pt-1 pb-5 text-sm text-slate-500">Tidak ada yang perlu ditindaklanjuti saat ini.</p>
            : <ul className="divide-y divide-slate-200/80 px-2 pb-2">{daftarTindakan}</ul>}
        </section>
      </div>
    </div>
  );
}
