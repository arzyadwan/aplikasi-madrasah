import Link from "next/link";
import { KosongTenang, Lencana, Panel, TautanTombol } from "@/components/ui";
import { daftarLibur } from "@/lib/data-libur";
import { jurnalMenunggu } from "@/lib/data-mobile";
import { masukBerikutnya, type Libur } from "@/lib/libur";
import { formatTanggal } from "@/lib/waktu";

const tautan = "text-[13px] font-semibold text-utama-700 hover:underline";

/** Isi Beranda pada hari libur: alasan libur, kapan masuk lagi, dan pekerjaan yang masih bisa diselesaikan. */
export async function BerandaLibur({ libur, tanggal, kini, hadir, operator }: { libur: Libur; tanggal: string; kini: boolean; hadir: number; operator: boolean }) {
  const [semua, menunggu] = await Promise.all([daftarLibur(), jurnalMenunggu(6)]);
  const berikut = semua.filter((l) => l.dari > tanggal && l.id !== libur.id).slice(0, 6);
  // Daftar libur yang pendek diletakkan di bawah supaya tidak menyisakan ruang kosong di layar lebar
  const sejajar = berikut.length > 2;
  return (
    <>
      <section className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-9 text-center">
        <Lencana nada="kuning">Hari libur</Lencana>
        <h2 className="mt-1 font-display text-[22px] font-bold break-words text-slate-900">{libur.nama}</h2>
        <p className="max-w-[56ch] text-sm text-balance text-slate-600">Jadwal, jurnal, dan absen tidak ditagih. Pelajaran dimulai lagi {formatTanggal(masukBerikutnya(semua, tanggal))}.</p>
        <p className="text-[13px] text-slate-500">{hadir ? `${hadir} pegawai tetap datang dan tercatat hadir.` : kini ? "Pegawai yang tetap datang masih bisa absen." : "Tidak ada pegawai yang tercatat hadir."}</p>
        {operator && <TautanTombol varian="garis" className="mt-3" href={`/admin/pengaturan?tab=libur&bulan=${tanggal.slice(0, 7)}`}>Lihat hari libur</TautanTombol>}
      </section>
      <div className={sejajar ? "grid items-start gap-5 xl:grid-cols-2" : "space-y-5"}>
        <Panel judul="Jurnal belum diperiksa" jumlah={menunggu.total} keterangan={menunggu.total > menunggu.jurnal.length ? `${menunggu.jurnal.length} terbaru dari semua tanggal` : undefined} tanpaPadding>
          {!menunggu.jurnal.length ? <KosongTenang>Semua jurnal sudah diperiksa.</KosongTenang> : <ul className={sejajar ? "" : "xl:columns-2 xl:gap-0"}>
            {menunggu.jurnal.map((j) => <li key={j.id} className="flex break-inside-avoid items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 text-[13px]">
              <span className="min-w-0"><Link href={`/jurnal/${j.id}`} className="font-semibold break-words text-slate-900 hover:text-utama-700 hover:underline">{j.mapel}, kelas {j.kelas}</Link><span className="block text-xs text-slate-500">{formatTanggal(j.tanggal)}, {j.guru}</span></span>
              <span className="shrink-0"><Lencana nada="kuning">Belum diperiksa</Lencana></span>
            </li>)}
          </ul>}
        </Panel>
        <Panel judul="Libur berikutnya" tanpaPadding aksi={operator && <Link href="/admin/pengaturan?tab=libur" className={tautan}>Semua</Link>}>
          {!berikut.length ? <KosongTenang>Belum ada libur lain yang dijadwalkan.</KosongTenang> : <ul className={sejajar ? "" : "xl:flex"}>
            {berikut.map((l) => <li key={l.id} className="flex-1 border-b border-slate-100 px-4 py-3 text-[13px]"><b className="font-semibold break-words text-slate-900">{l.nama}</b>
              <span className="block text-xs text-slate-500">{l.dari === l.sampai ? formatTanggal(l.dari) : `${formatTanggal(l.dari, false)} sampai ${formatTanggal(l.sampai, false)}`}</span></li>)}
          </ul>}
        </Panel>
      </div>
    </>
  );
}
