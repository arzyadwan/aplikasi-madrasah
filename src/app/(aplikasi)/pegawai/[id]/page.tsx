import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar, DeretKartuAngka, KartuAngka, KepalaHalaman, KosongTenang, Lencana, Panel, PanelGeser, TautanTombol } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { dicatatOperator } from "@/lib/catat-absen";
import { mulaiJurnal } from "@/lib/data-jam-mengajar";
import { db } from "@/lib/db";
import { pekanSekolah } from "@/lib/detail";
import { daftarLibur } from "@/lib/data-libur";
import { hariMasuk, liburPada } from "@/lib/libur";
import { aturDariPengaturan, dihitungSejak, hitungGuruJamMengajar, jpPertemuan, semesterDari } from "@/lib/jam-mengajar";
import { LABEL_KELOMPOK, validBulan } from "@/lib/rekap-pegawai";
import { LABEL_STATUS_GURU } from "@/lib/tipe";
import { HARI_SEKOLAH, NAMA_BULAN, NAMA_HARI, akhirBulan, dariDbDate, formatTanggal, jamLokal, keDbDate, nomorHari, rentangTanggal, tambahHari, tanggalLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Detail pegawai" };

const PERAN = { ADMIN: "Operator / TU", KEPALA: "Kepala madrasah", GURU: "Guru" } as const;
const KOTAK = { HADIR: "border-slate-200 bg-white text-slate-600", IZIN: "border-amber-200 bg-amber-50 text-amber-800", SAKIT: "border-blue-200 bg-blue-50 text-blue-700", DINAS: "border-blue-200 bg-blue-50 text-blue-700", CUTI: "border-blue-200 bg-blue-50 text-blue-700" } as const;
const NADA = { HADIR: "hijau", IZIN: "kuning", SAKIT: "biru", DINAS: "biru", CUTI: "biru" } as const;
const pukul = (d: Date) => jamLokal(d).replace(":", ".");
const namaBulan = (b: string) => `${NAMA_BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
const tglPendek = (t: string) => `${Number(t.slice(8))} ${NAMA_BULAN[Number(t.slice(5, 7)) - 1].slice(0, 3)}`;
const jarak = (m: number) => m >= 1000 ? `${(m / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km` : `${m} m`;

function Rinci({ data }: { data: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2 text-[13px] [&_dd]:break-words [&_dt]:text-slate-500">
    {data.map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd className="text-slate-900">{v}</dd></div>)}
  </dl>;
}

export default async function HalamanDetailPegawai({ params, searchParams }: PageProps<"/pegawai/[id]">) {
  const u = await wajibLogin(["ADMIN", "KEPALA"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const akun = await db.pengguna.findUnique({
    where: { id },
    select: { id: true, nama: true, username: true, peran: true, nip: true, noHp: true, aktif: true, pegawai: true, kelasWali: { select: { nama: true } },
      jadwal: { select: { id: true, guruId: true, hari: true, jamMulai: true, jamSelesai: true, kelas: { select: { nama: true } }, mapel: { select: { nama: true } } }, orderBy: { jamMulai: "asc" } } },
  });
  const pegawai = akun ? akun.pegawai : await db.pegawai.findUnique({ where: { id } });
  if (!akun && !pegawai) notFound();

  const operator = u.peran === "ADMIN";
  const nama = pegawai?.nama ?? akun!.nama;
  const hariIni = tanggalLokal(), kini = hariIni.slice(0, 7);
  const bulan = validBulan(sp.bulan) && sp.bulan <= kini ? sp.bulan : kini;
  const awal = `${bulan}-01`, akhir = akhirBulan(awal);
  const sebelum = tambahHari(awal, -1).slice(0, 7), sesudah = tambahHari(akhir, 1).slice(0, 7);
  const alamat = (b: string) => `/pegawai/${id}${b === kini ? "" : `?bulan=${b}`}`;

  const kepegawaian: [string, ReactNode][] = [
    ["Kelompok", pegawai ? LABEL_KELOMPOK[pegawai.kelompok] : "Belum masuk rekap honor"],
    ["Jabatan", pegawai?.jabatan || "Belum diisi"],
    ...(pegawai?.tugasTambahan ? [["Tugas tambahan", pegawai.tugasTambahan] as [string, ReactNode]] : []),
    ...(akun?.kelasWali.length ? [["Wali kelas", akun.kelasWali.map((k) => k.nama).join(", ")] as [string, ReactNode]] : []),
    ["NIP", akun?.nip || "Belum diisi"], ["No. HP", akun?.noHp || "Belum diisi"],
    ["Akun", akun ? `${akun.username} (${PERAN[akun.peran]})` : "Tanpa akun aplikasi"],
    ...(pegawai ? [["Honor", <Link key="h" href={`/laporan/pegawai?bulan=${bulan}`} className="font-semibold text-utama-700 hover:underline">Rekap {namaBulan(bulan)}</Link>] as [string, ReactNode]] : []),
  ];
  const kepala = (keterangan: string, aksi: ReactNode) => <KepalaHalaman
    jejak={[operator ? { label: "Pegawai", href: "/admin/pengguna" } : { label: "Kehadiran pegawai", href: "/kepala/guru" }, { label: "Detail" }]}
    judul={<span className="flex items-center gap-3"><Avatar nama={nama} besar />{nama}</span>}
    samping={(akun?.aktif === false || pegawai?.aktif === false) && <Lencana>{pegawai?.aktif === false ? "Tidak bekerja lagi" : "Akun nonaktif"}</Lencana>}
    keterangan={keterangan} aksi={<>{aksi}{operator && <TautanTombol varian="garis" href={`/admin/pengguna?edit=${id}`}>Ubah data</TautanTombol>}</>} />;

  if (!akun) return <div className="min-w-0">{kepala("Pegawai tanpa akun aplikasi", null)}
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel judul="Kepegawaian"><Rinci data={kepegawaian} /></Panel>
      <Panel judul="Absen dan jurnal"><p className="text-[13px] text-slate-600">Pegawai ini belum punya akun, jadi absennya tidak tercatat di aplikasi. Kehadirannya diisi operator di rekap honor bulanan.</p></Panel>
    </div></div>;

  const atur = aturDariPengaturan(await db.pengaturan.findUnique({ where: { id: 1 } }));
  const jurnalPertama = await mulaiJurnal();
  const semester = dihitungSejak(semesterDari(hariIni, atur), jurnalPertama);
  const [absen, absenPertama, foto, jurnalBulan, terisi, pertemuanJam] = await Promise.all([
    db.absensiGuru.findMany({ where: { penggunaId: id, tanggal: { gte: keDbDate(awal), lte: keDbDate(akhir) } } }),
    db.absensiGuru.findFirst({ orderBy: { tanggal: "asc" }, select: { tanggal: true } }),
    db.absensiGuru.findMany({ where: { penggunaId: id, fotoPath: { not: null } }, orderBy: { tanggal: "desc" }, take: 4, select: { id: true, tanggal: true } }),
    db.pertemuan.findMany({
      where: { guruId: id, tanggal: { gte: keDbDate(awal), lte: keDbDate(akhir) } }, orderBy: [{ tanggal: "desc" }, { jamMulai: "desc" }], take: 8,
      select: { id: true, tanggal: true, materi: true, pengganti: true, diperiksaPada: true, kelas: { select: { nama: true } }, mapel: { select: { nama: true } } },
    }),
    db.pertemuan.findMany({ where: { jadwal: { guruId: id }, tanggal: { gte: keDbDate(awal), lte: keDbDate(akhir) } }, select: { jadwalId: true, tanggal: true } }),
    db.pertemuan.findMany({ where: { guruId: id, tanggal: { gte: keDbDate(semester.dari), lte: keDbDate(hariIni < semester.sampai ? hariIni : semester.sampai) } }, select: { guruId: true, tanggal: true, jamMulai: true, jamSelesai: true, pengganti: true } }),
  ]);
  const libur = await daftarLibur(), masuk = hariMasuk(libur);
  const petaAbsen = new Map(absen.map((a) => [dariDbDate(a.tanggal), a]));
  const mulaiAbsen = absenPertama ? dariDbDate(absenPertama.tanggal) : null;
  // Hari ini belum dihitung tidak absen: orangnya masih bisa absen
  const tidakAbsen = rentangTanggal(awal, akhir).filter((t) => masuk(t) && mulaiAbsen && t >= mulaiAbsen && t < hariIni && !petaAbsen.has(t));
  const banyak = (s: keyof typeof KOTAK) => absen.filter((a) => a.status === s).length;
  const hadir = banyak("HADIR"), lain = (["SAKIT", "IZIN", "DINAS", "CUTI"] as const).filter((s) => banyak(s) > 0).map((s) => `${banyak(s)} ${LABEL_STATUS_GURU[s].toLowerCase()}`);

  const sudah = new Set(terisi.map((p) => `${p.jadwalId}|${dariDbDate(p.tanggal)}`));
  const belumJurnal = rentangTanggal(awal, akhir).filter((t) => masuk(t) && jurnalPertama && t >= jurnalPertama && t < hariIni)
    .flatMap((t) => akun.jadwal.filter((j) => j.hari === nomorHari(t) && !sudah.has(`${j.id}|${t}`)).map((j) => ({ kunci: j.id + t, t, kelas: j.kelas.nama, mapel: j.mapel.nama })));
  const jam = hitungGuruJamMengajar(semester, hariIni, { id, nama }, akun.jadwal, pertemuanJam.map((p) => ({ ...p, tanggal: dariDbDate(p.tanggal) })), atur.kuota, masuk);
  const mengajar = akun.jadwal.length > 0 || jam.terlaksana > 0;

  const dibuka = typeof sp.tanggal === "string" ? petaAbsen.get(sp.tanggal) : undefined;
  const absenKini = bulan === kini ? petaAbsen.get(hariIni) : undefined;
  const keAbsen = (t: string) => `/pegawai/${id}?bulan=${bulan}&tanggal=${t}`;

  return (
    <div className="min-w-0">
      {kepala([PERAN[akun.peran], pegawai?.jabatan, absenKini && `hari ini ${LABEL_STATUS_GURU[absenKini.status].toLowerCase()}${absenKini.status === "HADIR" ? ` pukul ${pukul(absenKini.waktuMasuk)}` : ""}`].filter(Boolean).join(", "),
        operator && bulan === kini && akun.aktif && !absenKini && <TautanTombol varian="garis" href={`/kepala/guru?tanggal=${hariIni}&catat=${id}`}>Catat izin</TautanTombol>)}

      {dibuka && (
        <PanelGeser terbuka tutupKe={alamat(bulan)} judul={formatTanggal(dariDbDate(dibuka.tanggal))} keterangan={nama}>
          <div className="space-y-4">
            <Rinci data={[
              ["Status", <Lencana key="s" nada={NADA[dibuka.status]}>{LABEL_STATUS_GURU[dibuka.status]}</Lencana>],
              [dicatatOperator(dibuka.idKlien) ? "Dicatat" : "Jam absen", `${pukul(dibuka.waktuMasuk)}${dicatatOperator(dibuka.idKlien) ? " oleh operator" : ""}`],
              ["Lokasi", dibuka.lat == null ? "Tidak tercatat" : <span key="l">{dibuka.jarakMeter != null ? `${jarak(dibuka.jarakMeter)} dari madrasah${dibuka.dalamRadius === false ? ", di luar area" : ""}` : "Tercatat"} <a className="font-semibold text-utama-700 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${dibuka.lat},${dibuka.lng}`}>Buka peta</a></span>],
              ["Keterangan", dibuka.keterangan || "Tidak ada"],
            ]} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {dibuka.fotoPath && <img src={`/api/foto/${dibuka.id}`} alt={`Foto absen ${nama}`} className="aspect-3/4 w-full max-w-72 rounded-xl bg-slate-100 object-cover" />}
          </div>
        </PanelGeser>
      )}

      <div className="space-y-5">
        <DeretKartuAngka>
          <KartuAngka label={`Hadir ${namaBulan(bulan)}`} nilai={hadir} satuan="hari" keterangan={lain.length ? lain.join(", ") : "Tanpa izin, sakit, dinas, atau cuti"} />
          <KartuAngka label="Tidak absen" nilai={tidakAbsen.length} satuan="hari" nadaNilai={tidakAbsen.length ? "merah" : undefined} keterangan="Hari sekolah tanpa catatan absen, tidak termasuk hari libur dan hari ini" />
          <KartuAngka label="Jam mengajar semester ini" nilai={mengajar ? jam.terlaksana : "–"} penyebut={mengajar ? jam.jpSeharusnya : undefined} satuan={mengajar ? "jam" : undefined} keterangan={mengajar ? `Dibanding jadwalnya sejak ${formatTanggal(semester.dari, false)}` : "Tidak mengajar"} />
          <KartuAngka label="Jurnal belum diisi" nilai={mengajar ? belumJurnal.length : "–"} nadaNilai={belumJurnal.length ? "merah" : undefined}
            keterangan={!mengajar ? "Tidak mengajar" : belumJurnal.length ? `${belumJurnal.slice(-3).map((b) => `${tglPendek(b.t)} ${b.kelas}`).join(", ")}${belumJurnal.length > 3 ? `, dan ${belumJurnal.length - 3} lagi` : ""}` : "Semua pelajaran bulan ini sudah diisi"} />
        </DeretKartuAngka>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <Panel judul={`Absen ${namaBulan(bulan)}`} aksi={<>
              <TautanTombol kecil varian="garis" scroll={false} href={alamat(sebelum)}>{NAMA_BULAN[Number(sebelum.slice(5)) - 1]}</TautanTombol>
              {bulan < kini && <TautanTombol kecil varian="garis" scroll={false} href={alamat(sesudah)}>{NAMA_BULAN[Number(sesudah.slice(5)) - 1]}</TautanTombol>}
            </>}>
              <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
                {HARI_SEKOLAH.map((h) => <span key={h} className="truncate text-xs text-slate-500">{NAMA_HARI[h]}</span>)}
                {pekanSekolah(awal, akhir).flat().map((t, i) => {
                  if (!t) return <span key={`k${i}`} />;
                  const a = petaAbsen.get(t);
                  const alpa = tidakAbsen.includes(t);
                  const hariLibur = liburPada(libur, t);
                  const isi = <><b className="block font-semibold text-slate-900">{Number(t.slice(8))}</b><span className="block leading-tight break-words">{a ? (a.status === "HADIR" ? pukul(a.waktuMasuk) : LABEL_STATUS_GURU[a.status]) : hariLibur ? "Libur" : alpa ? "Tidak absen" : t === hariIni ? "Belum absen" : ""}</span>
                    {a?.dalamRadius === false && <span className="block leading-tight text-red-700">Luar area</span>}</>;
                  const gaya = `block min-h-[58px] min-w-0 rounded-lg border p-1.5 text-[11.5px] tabular-nums sm:px-2.5 sm:py-2 sm:text-[12.5px] ${a ? KOTAK[a.status] : hariLibur ? "border-amber-200 bg-amber-50 text-amber-800" : alpa ? "border-red-200 bg-red-50 text-red-700" : "border-dashed border-slate-200 text-slate-500"}`;
                  return a ? <Link key={t} scroll={false} href={keAbsen(t)} aria-label={`${formatTanggal(t)}, ${LABEL_STATUS_GURU[a.status]}, lihat rincian`} className={`${gaya} hover:border-slate-400`}>{isi}</Link> : <div key={t} className={gaya} title={hariLibur?.nama}>{isi}</div>;
                })}
              </div>
              <p className="mt-3 text-xs text-slate-500">Jam pada kotak adalah waktu absen masuk. Ketuk tanggalnya untuk melihat foto, lokasi, dan keterangan.</p>
            </Panel>
            {mengajar && <Panel judul={`Jurnal ${namaBulan(bulan)}`} keterangan={jurnalBulan.length === 8 ? "8 jurnal terbaru" : undefined} tanpaPadding aksi={<Link href={`/kepala/jurnal?tanggal=${jurnalBulan[0] ? dariDbDate(jurnalBulan[0].tanggal) : hariIni}&guru=${id}`} className="text-[13px] font-semibold text-utama-700 hover:underline">Buka jurnal mengajar</Link>}>
              {!jurnalBulan.length ? <KosongTenang>Belum ada jurnal bulan ini.</KosongTenang> : <ul className="divide-y divide-slate-100">
                {jurnalBulan.map((p) => <li key={p.id} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-[13px]">
                  <b className="font-semibold text-slate-900">{tglPendek(dariDbDate(p.tanggal))}</b>
                  <span className="min-w-0"><Link href={`/jurnal/${p.id}`} className="font-medium break-words text-slate-900 hover:text-utama-700 hover:underline">{p.materi}</Link><span className="block text-xs text-slate-500">{p.mapel.nama}, kelas {p.kelas.nama}{p.pengganti && ", sebagai pengganti"}</span></span>
                  <Lencana nada={p.diperiksaPada ? "hijau" : "kuning"}>{p.diperiksaPada ? "Diperiksa" : "Belum diperiksa"}</Lencana>
                </li>)}
              </ul>}
            </Panel>}
          </div>
          <div className="grid min-w-0 items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
            {akun.jadwal.length > 0 && <Panel judul="Jadwal per pekan" aksi={<span className="text-xs text-slate-500">{akun.jadwal.reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0)} jam</span>} tanpaPadding>
              <ul className="divide-y divide-slate-100">
                {HARI_SEKOLAH.filter((h) => akun.jadwal.some((j) => j.hari === h)).map((h) => <li key={h} className="grid grid-cols-[64px_minmax(0,1fr)] gap-3 px-4 py-2.5 text-[13px]">
                  <b className="font-semibold text-slate-900">{NAMA_HARI[h]}</b>
                  <span className="space-y-1">{akun.jadwal.filter((j) => j.hari === h).map((j) => <span key={j.id} className="block break-words text-slate-700">Jam {j.jamMulai}{j.jamSelesai > j.jamMulai && `–${j.jamSelesai}`}, {j.kelas.nama} <span className="text-slate-500">{j.mapel.nama}</span></span>)}</span>
                </li>)}
              </ul>
            </Panel>}
            {foto.length > 0 && <Panel judul="Foto absen terakhir">
              <ul className="grid grid-cols-4 gap-2">
                {foto.map((f) => { const t = dariDbDate(f.tanggal); return <li key={f.id}><Link scroll={false} href={`/pegawai/${id}?bulan=${t.slice(0, 7)}&tanggal=${t}`} className="block text-xs text-slate-500">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/foto/${f.id}`} alt={`Foto absen ${formatTanggal(t, false)}`} loading="lazy" className="aspect-3/4 w-full rounded-lg bg-slate-100 object-cover" /><span className="mt-1 block">{tglPendek(t)}</span>
                </Link></li>; })}
              </ul>
            </Panel>}
            <Panel judul="Kepegawaian"><Rinci data={kepegawaian} /></Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
