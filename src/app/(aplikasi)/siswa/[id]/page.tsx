import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, ChipFilter, DeretChip, KepalaHalaman, KosongTenang, Lencana, Panel, Tabel, TautanTombol } from "@/components/ui";
import { pimpinanAtauTU, wajibLogin } from "@/lib/auth";
import { hitungStatus, semesterDari as semesterNilai } from "@/lib/buku";
import { db } from "@/lib/db";
import { daftarLibur } from "@/lib/data-libur";
import { liburPada } from "@/lib/libur";
import { hariTidakHadir, pekanSekolah, ringkasPerHari } from "@/lib/detail";
import { aturDariPengaturan, semesterDari, semesterSebelumnya } from "@/lib/jam-mengajar";
import { LABEL_STATUS_SISWA } from "@/lib/tipe";
import { NAMA_BULAN, NAMA_HARI, HARI_SEKOLAH, dariDbDate, formatTanggal, keDbDate, nomorHari, tanggalLokal } from "@/lib/waktu";
import { formatNilai, hitungNilai, type Kolom, type Nilai } from "../../../../../mobile/src/lib/nilai";

export const metadata: Metadata = { title: "Detail siswa" };

const NADA = { H: "hijau", S: "biru", I: "kuning", A: "merah" } as const;
const KOTAK = { H: "bg-emerald-200", S: "bg-blue-600", I: "bg-amber-600", A: "bg-red-600" } as const;
const satuDesimal = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export default async function HalamanDetailSiswa({ params, searchParams }: PageProps<"/siswa/[id]">) {
  const u = await wajibLogin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await db.siswa.findUnique({ where: { id }, include: { kelas: { include: { waliKelas: { select: { id: true, nama: true } } } } } });
  const pimpinan = pimpinanAtauTU(u);
  if (!s || !(pimpinan || s.kelas?.waliKelas?.id === u.id)) notFound();

  const hariIni = tanggalLokal();
  const atur = aturDariPengaturan(await db.pengaturan.findUnique({ where: { id: 1 } }));
  const sekarang = semesterDari(hariIni, atur), sebelumnya = semesterSebelumnya(sekarang, atur);
  const semester = sp.semester === sebelumnya.kode ? sebelumnya : sekarang;
  const [absensi, isianNilai] = await Promise.all([
    db.absensiSiswa.findMany({
      where: { siswaId: id, pertemuan: { tanggal: { gte: keDbDate(semester.dari), lte: keDbDate(semester.sampai) } } },
      select: { status: true, keterangan: true, pertemuan: { select: { id: true, tanggal: true, mapel: { select: { nama: true } }, kelas: { select: { id: true, waliKelasId: true } } } } },
      orderBy: [{ pertemuan: { tanggal: "asc" } }, { pertemuan: { jamMulai: "asc" } }],
    }),
    db.nilaiSiswa.findMany({ where: { siswaId: id, semester: semesterNilai(semester.dari).mulai }, include: { mapel: { select: { nama: true, urutan: true } }, kelas: { select: { nama: true } } } }),
  ]);
  const catatan = absensi.map((a) => ({ tanggal: dariDbDate(a.pertemuan.tanggal), status: a.status, keterangan: a.keterangan, pertemuanId: a.pertemuan.id, pelajaran: a.pertemuan.mapel.nama }));
  const r = hitungStatus(catatan.map((c) => c.status));
  const perHari = ringkasPerHari(catatan);
  const tidakHadir = hariTidakHadir(catatan);
  const libur = await daftarLibur();
  const pekan = pekanSekolah(semester.dari, semester.sampai);
  const bulanPekan = pekan.map((p) => Number(p.find(Boolean)!.slice(5, 7)));

  const buku = new Map<string, { mapel: string; urutan: number; kelas: string; nilai: Nilai }>();
  for (const n of isianNilai) {
    const kunci = `${n.kelasId}|${n.mapelId}`;
    const b = buku.get(kunci) ?? { mapel: n.mapel.nama, urutan: n.mapel.urutan, kelas: n.kelas.nama, nilai: {} };
    b.nilai[n.kolom as Kolom] = Number(n.nilai);
    buku.set(kunci, b);
  }
  const nilai = [...buku.values()].sort((a, b) => a.urutan - b.urutan || a.mapel.localeCompare(b.mapel, "id"));
  const namaKelas = s.kelas?.nama ?? "Tanpa kelas";
  // Rekap semester lalu ada di kelas siswa waktu itu, yang bisa berbeda dari kelasnya sekarang
  const kelasRekap = absensi.at(-1)?.pertemuan.kelas ?? (s.kelas && { id: s.kelas.id, waliKelasId: s.kelas.waliKelas?.id ?? null });

  return (
    <div className="min-w-0">
      <KepalaHalaman jejak={[u.peran === "ADMIN" ? { label: "Siswa & kelas", href: "/admin/siswa" } : { label: "Siswa" },
        { label: namaKelas, ...(s.kelas && (u.peran === "ADMIN" ? { href: `/admin/siswa?kelas=${s.kelas.id}` } : s.kelas.waliKelas?.id === u.id ? { href: `/wali?kelas=${s.kelas.id}` } : {})) }]}
        judul={<span className="flex items-center gap-3"><Avatar nama={s.nama} besar />{s.nama}</span>} samping={!s.aktif && <Lencana nada="kuning">Nonaktif</Lencana>}
        keterangan={`${s.kelas ? `Kelas ${namaKelas}, wali kelas ${s.kelas.waliKelas?.nama ?? "belum ditetapkan"}` : namaKelas}. NIS ${s.nis || "belum diisi"}, NISN ${s.nisn || "belum diisi"}, ${s.jk === "L" ? "laki-laki" : "perempuan"}`}
        aksi={<>
          {u.peran === "ADMIN" && <TautanTombol varian="garis" href={`/admin/siswa?edit=${s.id}`}>Ubah data</TautanTombol>}
          {kelasRekap && (pimpinan || kelasRekap.waliKelasId === u.id) && <TautanTombol varian="garis" prefetch={false} download href={`/api/laporan?jenis=siswa&kelas=${kelasRekap.id}&dari=${semester.dari}&sampai=${semester.sampai}`}>Unduh rekap kelas</TautanTombol>}
        </>} />

      <div className="space-y-5">
        <Panel judul={`Kehadiran semester ${semester.nama}`} keterangan={`${formatTanggal(semester.dari, false)} sampai ${formatTanggal(semester.sampai, false)}`} tanpaPadding
          aksi={<DeretChip label="Semester">
            <ChipFilter aktif={semester === sekarang} href={`/siswa/${id}`}>Semester ini</ChipFilter>
            <ChipFilter aktif={semester === sebelumnya} href={`/siswa/${id}?semester=${sebelumnya.kode}`}>Semester sebelumnya</ChipFilter>
          </DeretChip>}>
          <div className="grid lg:grid-cols-[230px_minmax(0,1fr)]">
            <div className="p-5">
              <p className="font-display text-[42px] leading-none font-bold tracking-tight text-slate-900 tabular-nums">{catatan.length ? `${satuDesimal((100 * r.H) / catatan.length)}%` : "–"}</p>
              <p className="mt-1.5 text-xs text-slate-500">{catatan.length ? `hadir dari ${catatan.length} pertemuan` : "Belum ada catatan semester ini"}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-1.5 text-[13px] lg:grid-cols-1">
                {(["H", "S", "I", "A"] as const).map((k) => <div key={k} className="flex items-center gap-2"><span aria-hidden="true" className={`size-3 rounded-[3px] ${KOTAK[k]}`} /><dt>{LABEL_STATUS_SISWA[k]}</dt><dd className="ml-auto font-semibold text-slate-900 tabular-nums">{r[k]}</dd></div>)}
              </dl>
            </div>
            <div className="min-w-0 border-t border-slate-100 p-5 lg:border-t-0 lg:border-l">
              <div className="grid grid-flow-col gap-[2px] sm:gap-1" style={{ gridTemplateRows: "18px repeat(6, auto)", gridTemplateColumns: "32px", gridAutoColumns: "minmax(0, 1fr)" }}>
                <span />
                {HARI_SEKOLAH.map((h) => <span key={h} className="self-center text-[11.5px] text-slate-500">{NAMA_HARI[h].slice(0, 3)}</span>)}
                {pekan.map((p, i) => [
                  <span key={`b${i}`} className="text-[11.5px] whitespace-nowrap text-slate-500">{bulanPekan[i] !== bulanPekan[i - 1] ? NAMA_BULAN[bulanPekan[i] - 1].slice(0, 3) : ""}</span>,
                  ...p.map((t, j) => {
                    if (!t) return <span key={`${i}-${j}`} />;
                    const st = perHari.get(t), hariLibur = liburPada(libur, t);
                    const nama = `${formatTanggal(t)}: ${st ? LABEL_STATUS_SISWA[st] : hariLibur ? `libur, ${hariLibur.nama}` : t > hariIni ? "belum berlangsung" : "tidak ada catatan"}`;
                    const gaya = `block h-[18px] rounded-[3px] sm:h-6 sm:rounded ${st ? KOTAK[st] : hariLibur ? "border border-dashed border-amber-400 bg-amber-50" : t > hariIni ? "border border-slate-100" : "bg-slate-100"}`;
                    return st && st !== "H" ? <a key={t} href={`#h-${t}`} title={nama} aria-label={nama} className={gaya} /> : <span key={t} title={nama} className={gaya} />;
                  }),
                ])}
              </div>
              <p className="mt-3 text-xs text-slate-500">Satu kotak adalah satu hari sekolah; abu-abu berarti tidak ada catatan, dan garis putus-putus kuning berarti libur. Ketuk kotak berwarna untuk melihat alasannya di bawah.</p>
            </div>
          </div>
        </Panel>

        <div className={`grid items-start gap-5 ${nilai.length ? "xl:grid-cols-2" : ""}`}>
          <Panel judul="Tidak hadir" keterangan={`${new Set(tidakHadir.map((h) => h.tanggal)).size} hari, ${catatan.length - r.H} pertemuan`} tanpaPadding>
            {!tidakHadir.length ? <KosongTenang>{catatan.length ? "Selalu hadir pada semester ini." : "Belum ada catatan kehadiran."}</KosongTenang> : (
              <ul className={nilai.length ? "" : "xl:columns-2 xl:gap-0"}>
                {tidakHadir.map((h, i) => (
                  <li key={`${h.tanggal}${h.status}`} id={tidakHadir[i - 1]?.tanggal === h.tanggal ? undefined : `h-${h.tanggal}`} className="grid scroll-mt-16 break-inside-avoid border-b border-slate-100 grid-cols-[92px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-[13px] target:bg-amber-50">
                    <span><b className="block font-semibold text-slate-900">{Number(h.tanggal.slice(8))} {NAMA_BULAN[Number(h.tanggal.slice(5, 7)) - 1].slice(0, 3)}</b><span className="text-xs text-slate-500">{NAMA_HARI[nomorHari(h.tanggal)]}</span></span>
                    <span className="min-w-0"><span className="block break-words text-slate-800">{h.keterangan || "Tanpa keterangan"}</span>
                      <span className="flex flex-wrap gap-x-3 text-xs">{h.pelajaran.map((p) => <Link key={p.id} href={`/jurnal/${p.id}`} className="py-0.5 font-medium text-utama-700 hover:underline">{p.nama}</Link>)}</span></span>
                    <Lencana nada={NADA[h.status]}>{LABEL_STATUS_SISWA[h.status]}</Lencana>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel judul="Nilai" keterangan="Diisi guru mapel dari aplikasi HP. Nilai rapor muncul setelah nilai ujian diisi." tanpaPadding>
            {!nilai.length ? <KosongTenang>Belum ada nilai pada semester ini.</KosongTenang> : (
              <Tabel className="max-sm:[&_td]:px-2 max-sm:[&_thead_th]:px-2">
                <thead><tr><th>Mapel</th><th className="text-right">Tugas</th><th className="text-right">Ulangan</th><th className="text-right">Ujian</th><th className="text-right">Rapor</th></tr></thead>
                <tbody>{nilai.map((n) => {
                  const h = hitungNilai(n.nilai);
                  return <tr key={n.kelas + n.mapel}><td className="font-semibold text-slate-900">{n.mapel}{n.kelas !== s.kelas?.nama && <span className="block text-xs font-normal text-slate-500">Kelas {n.kelas}</span>}</td>
                    <td className="text-right">{formatNilai(h.tugas)}</td><td className="text-right">{formatNilai(h.uh)}</td><td className="text-right">{formatNilai(n.nilai.NU ?? null)}</td><td className="text-right font-semibold text-slate-900">{formatNilai(h.rapor)}</td></tr>;
                })}</tbody>
              </Tabel>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
