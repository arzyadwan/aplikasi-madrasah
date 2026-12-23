import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormAksi } from "@/components/form-aksi";
import { Avatar, KepalaHalaman, KosongTenang, Lencana, Panel, PanelGeser, TautanTombol } from "@/components/ui";
import { pimpinanAtauTU, wajibLogin } from "@/lib/auth";
import { hitungStatus } from "@/lib/buku";
import { db } from "@/lib/db";
import { bolehKoreksi, namaBeda, type Perubahan } from "@/lib/koreksi";
import { LABEL_STATUS_SISWA, type StatusSiswa } from "@/lib/tipe";
import { dariDbDate, formatTanggal, jamLokal, tanggalLokal } from "@/lib/waktu";
import { koreksiKehadiran } from "./aksi";

export const metadata: Metadata = { title: "Detail jurnal" };

const NADA = { H: "hijau", S: "biru", I: "kuning", A: "merah" } as const;
const PILIH = {
  H: "has-checked:border-emerald-700 has-checked:bg-emerald-700", S: "has-checked:border-blue-600 has-checked:bg-blue-600",
  I: "has-checked:border-amber-700 has-checked:bg-amber-700", A: "has-checked:border-red-600 has-checked:bg-red-600",
} as const;
const STATUS = ["H", "S", "I", "A"] as const;
const titik = (jam: string) => jam.replace(":", ".");
const waktu = (d: Date) => `${formatTanggal(tanggalLokal(d), false)} pukul ${titik(jamLokal(d))}`;

export default async function HalamanDetailJurnal({ params, searchParams }: PageProps<"/jurnal/[id]">) {
  const u = await wajibLogin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const p = await db.pertemuan.findUnique({
    where: { id },
    include: {
      kelas: { select: { nama: true, waliKelasId: true } }, mapel: { select: { nama: true } }, guru: { select: { id: true, nama: true } },
      jadwal: { select: { guruId: true, guru: { select: { nama: true } }, mapel: { select: { nama: true } } } },
      diperiksaOleh: { select: { nama: true } },
      absensi: { select: { siswaId: true, status: true, keterangan: true, siswa: { select: { nama: true, nis: true } } } },
      koreksi: { orderBy: { dibuatPada: "asc" } },
    },
  });
  const pimpinan = pimpinanAtauTU(u);
  const wali = p?.kelas.waliKelasId === u.id;
  if (!p || !(pimpinan || wali || p.guruId === u.id || p.jadwal?.guruId === u.id)) notFound();

  const jam = await db.jamPelajaran.findMany({ where: { jamKe: { in: [p.jamMulai, p.jamSelesai] } } });
  const mulai = jam.find((j) => j.jamKe === p.jamMulai)?.mulai, selesai = jam.find((j) => j.jamKe === p.jamSelesai)?.selesai;
  const tanggal = dariDbDate(p.tanggal);
  const siswa = [...p.absensi].sort((a, b) => Number(a.status === "H") - Number(b.status === "H") || a.siswa.nama.localeCompare(b.siswa.nama, "id"));
  const nama = (s: (typeof siswa)[number]["siswa"]) => namaBeda(s, siswa.map((a) => a.siswa));
  const r = hitungStatus(siswa.map((a) => a.status));
  const koreksi = bolehKoreksi(u.peran, tanggal, tanggalLokal()) && siswa.length > 0;
  const daftarJurnal = pimpinan ? `/kepala/jurnal?tanggal=${tanggal}` : p.guruId === u.id ? "/guru/riwayat" : `/wali?tanggal=${tanggal}`;
  const riwayat = [
    { id: "isi", teks: `${p.guru.nama} mengisi jurnal`, oleh: waktu(p.diisiDiPerangkat ?? p.dibuatPada), waktu: p.dibuatPada, alasan: "" },
    ...(p.diperiksaPada ? [{ id: "periksa", teks: `${p.diperiksaOleh?.nama ?? "Kepala madrasah"} memeriksa jurnal`, oleh: waktu(p.diperiksaPada), waktu: p.diperiksaPada, alasan: "" }] : []),
    ...p.koreksi.map((k) => ({
      id: k.id, waktu: k.dibuatPada, alasan: k.alasan, oleh: `${k.olehNama}, ${waktu(k.dibuatPada)}`,
      teks: (k.perubahan as unknown as Perubahan[]).map((c) => `${c.nama}: ${LABEL_STATUS_SISWA[c.dari]} menjadi ${LABEL_STATUS_SISWA[c.menjadi]}`).join("; "),
    })),
  ].sort((a, b) => a.waktu.getTime() - b.waktu.getTime());

  return (
    <div className="min-w-0">
      <KepalaHalaman jejak={[{ label: pimpinan ? "Jurnal mengajar" : p.guruId === u.id ? "Riwayat mengajar" : `Kelas ${p.kelas.nama}`, href: daftarJurnal }, { label: formatTanggal(tanggal, false) }]}
        judul={`${p.mapel.nama}, kelas ${p.kelas.nama}`} samping={p.pengganti && <Lencana nada="kuning">Guru pengganti</Lencana>}
        keterangan={`${formatTanggal(tanggal)}, jam ke-${p.jamMulai}${p.jamSelesai > p.jamMulai ? ` sampai ${p.jamSelesai}` : ""}${mulai && selesai ? ` (${titik(mulai)}–${titik(selesai)})` : ""}`}
        aksi={koreksi && <TautanTombol href={`/jurnal/${id}?koreksi=1`} scroll={false}>Koreksi kehadiran</TautanTombol>} />

      {koreksi && sp.koreksi === "1" && (
        <PanelGeser terbuka tutupKe={`/jurnal/${id}`} judul="Koreksi kehadiran" keterangan={`${p.mapel.nama} ${p.kelas.nama}, ${formatTanggal(tanggal, false)}`}>
          <FormAksi aksi={koreksiKehadiran} tombol="Simpan koreksi" className="grid gap-3" gayaTombol="sticky bottom-0 min-h-11 shadow-[0_12px_0_12px_white]">
            <input type="hidden" name="id" value={id} />
            <label className="block">Alasan koreksi (wajib)
              <textarea name="alasan" rows={2} maxLength={200} required className="masukan" placeholder="Contoh: surat sakit baru diterima hari ini" />
            </label>
            {siswa.map((a) => (
              <fieldset key={a.siswaId} className="flex min-w-0 items-center justify-between gap-3">
                <legend className="sr-only">{nama(a.siswa)}</legend>
                <span aria-hidden="true" className="min-w-0 text-[13px] text-slate-900">{nama(a.siswa)}</span>
                <input type="hidden" name="siswa" value={a.siswaId} />
                <input type="hidden" name={`semula-${a.siswaId}`} value={a.status} />
                <span className="flex shrink-0 gap-1">
                  {STATUS.map((s) => (
                    <label key={s} title={LABEL_STATUS_SISWA[s]} className={`grid size-9 cursor-pointer place-items-center rounded-lg border border-slate-200 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-utama-600 ${PILIH[s]}`}>
                      <input type="radio" name={`status-${a.siswaId}`} value={s} defaultChecked={a.status === s} aria-label={LABEL_STATUS_SISWA[s]} className="sr-only" />
                      <span aria-hidden="true" className="font-semibold">{s}</span>
                    </label>
                  ))}
                </span>
              </fieldset>
            ))}
          </FormAksi>
        </PanelGeser>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Panel judul="Materi">
            <p className="max-w-[70ch] text-base font-semibold break-words text-slate-900">{p.materi}</p>
            {p.kd && <p className="mt-1.5 max-w-[70ch] text-sm break-words text-slate-700">KD: {p.kd}</p>}
            {p.catatan && <p className="mt-3 max-w-[70ch] text-sm break-words text-slate-700"><b className="font-semibold text-slate-900">Catatan guru:</b> {p.catatan}</p>}
          </Panel>
          <Panel judul={`Kehadiran ${siswa.length} siswa`} keterangan={`${r.H} hadir, ${r.S} sakit, ${r.I} izin, ${r.A} alpa`} tanpaPadding>
            {!siswa.length && <KosongTenang>Tidak ada catatan kehadiran di jurnal ini.</KosongTenang>}
            <ul className="-mb-px grid sm:grid-cols-2">
              {siswa.map((a) => (
                <li key={a.siswaId} className="flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-2 sm:odd:border-r">
                  <Avatar nama={a.siswa.nama} />
                  <div className="min-w-0 flex-1 text-[13px]">
                    {pimpinan || wali ? <Link href={`/siswa/${a.siswaId}`} className="font-medium break-words text-slate-900 hover:text-utama-700 hover:underline">{nama(a.siswa)}</Link>
                      : <span className="font-medium break-words text-slate-900">{nama(a.siswa)}</span>}
                    {a.keterangan && <p className="text-xs break-words text-slate-500">{a.keterangan}</p>}
                  </div>
                  {a.status === "H" ? <span className="text-xs font-medium text-emerald-700">Hadir</span> : <Lencana nada={NADA[a.status as StatusSiswa]}>{LABEL_STATUS_SISWA[a.status]}</Lencana>}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className="grid min-w-0 items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
          <Panel judul="Pemeriksaan" aksi={<Lencana nada={p.diperiksaPada ? "hijau" : "kuning"}>{p.diperiksaPada ? "Diperiksa" : "Belum diperiksa"}</Lencana>}>
            <dl className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-3 gap-y-2 text-[13px] [&_dd]:break-words [&_dt]:text-slate-500">
              <dt>Guru</dt><dd>{pimpinan ? <Link href={`/pegawai/${p.guru.id}`} className="font-semibold text-utama-700 hover:underline">{p.guru.nama}</Link> : p.guru.nama}</dd>
              {p.pengganti && p.jadwal && <><dt>Menggantikan</dt><dd>{p.jadwal.guru.nama}, {p.jadwal.mapel.nama}</dd></>}
              {p.diperiksaPada && <><dt>Diperiksa</dt><dd>{p.diperiksaOleh?.nama ?? "Kepala madrasah"}, {waktu(p.diperiksaPada)}</dd></>}
              <dt>Catatan kepala</dt><dd>{p.catatanKepala ?? "Tidak ada"}</dd>
            </dl>
          </Panel>
          <Panel judul="Riwayat perubahan" tanpaPadding>
            <ol className="divide-y divide-slate-100">
              {riwayat.map((x) => <li key={x.id} className="px-4 py-3 text-[13px] break-words text-slate-900">{x.teks}
                {x.alasan && <span className="block text-slate-700">Alasan: {x.alasan}</span>}
                <span className="block text-xs text-slate-500">{x.oleh}</span>
              </li>)}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
