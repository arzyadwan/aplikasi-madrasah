import {
  KepalaHalaman, DeretChip, ChipFilter, PanelGeser, KosongTenang,
} from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { JADWAL_MAPEL } from "@/lib/menu";
import { db } from "@/lib/db";
import { tanpaGelar } from "@/lib/data-beranda";
import { HARI_SEKOLAH, NAMA_HARI, nomorHari, tanggalLokal } from "@/lib/waktu";
import Link from "next/link";
import { FormAksi } from "@/components/form-aksi";
import { jpPertemuan } from "@/lib/jam-mengajar";
import { daftarIstirahat, istirahatDiTengah } from "@/lib/jam-pelajaran";
import { kodeMapel } from "@/lib/mapel-pengganti";
import { hapusJadwal, simpanJadwal } from "./aksi";
import JadwalHP, { type BarisHP } from "./jadwal-hp";
import { IsianJam } from "./isian-jam";

export const metadata: Metadata = { title: "Jadwal Pelajaran" };

const HARI = HARI_SEKOLAH;
const titik = (jam: string) => jam.replace(":", ".");
const jumlahJam = (daftar: readonly { jamMulai: number; jamSelesai: number }[]) => daftar.reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0);

export default async function HalamanJadwal({ searchParams }: PageProps<"/admin/jadwal">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const [kelas, mapel, guru, jam] = await Promise.all([
    db.kelas.findMany({ select: { id: true, nama: true, jadwal: { select: { jamMulai: true, jamSelesai: true } }, waliKelas: { select: { nama: true } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
    db.mapel.findMany({ select: { id: true, nama: true }, orderBy: [{ urutan: "asc" }, { nama: "asc" }] }),
    db.pengguna.findMany({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    db.jamPelajaran.findMany({ orderBy: { jamKe: "asc" } }),
  ]);
  const terpilih = kelas.find((k) => k.id === sp.kelas) ?? kelas[0];
  const jadwal = terpilih
    ? await db.jadwal.findMany({
        where: { kelasId: terpilih.id },
        include: { mapel: { select: { nama: true, kode: true } }, guru: { select: { nama: true } } },
        orderBy: [{ hari: "asc" }, { jamMulai: "asc" }],
      })
    : [];
  const mulai = (k: number) => jam.find((x) => x.jamKe === k)?.mulai ?? "";
  const selesai = (k: number) => jam.find((x) => x.jamKe === k)?.selesai ?? "";

  // Baris matriks = tiap jam pelajaran; jeda waktu di antaranya jadi baris istirahat.
  // Mapel yang lebih dari satu jam pelajaran menempati beberapa baris (rowSpan).
  const baris: ({ jam: number } | { jeda: [string, string] })[] = [];
  const istirahat = daftarIstirahat(jam);
  jam.forEach((x) => {
    baris.push({ jam: x.jamKe });
    const r = istirahat.find((y) => y.setelah === x.jamKe);
    if (r) baris.push({ jeda: [r.mulai, r.selesai] });
  });
  const indeksJam = (k: number) => baris.findIndex((b) => "jam" in b && b.jam === k);
  const barisHP: BarisHP[][] = HARI.map((hari) => {
    const sesi = jadwal.filter((j) => j.hari === hari);
    const hasil: BarisHP[] = [];
    let i = 0;

    while (i < baris.length) {
      const r = baris[i];
      if ("jeda" in r) {
        hasil.push({ jenis: "jeda", mulai: r.jeda[0], selesai: r.jeda[1] });
        i++;
        continue;
      }

      const j = sesi.find((x) => x.jamMulai === r.jam);
      if (j) {
        hasil.push({
          jenis: "mapel",
          id: j.id,
          jamMulai: j.jamMulai,
          jamSelesai: j.jamSelesai,
          mulai: mulai(j.jamMulai),
          selesai: selesai(j.jamSelesai),
          nama: j.mapel.nama,
          guru: tanpaGelar(j.guru.nama),
          istirahat: istirahatDiTengah(istirahat, j.jamMulai, j.jamSelesai),
        });
        i = indeksJam(j.jamSelesai) + 1;
        continue;
      }

      const jamMulai = r.jam;
      let jamSelesai = r.jam;
      i++;
      while (
        i < baris.length
      ) {
        const b = baris[i];
        if (!("jam" in b) || sesi.some((x) => x.jamMulai === b.jam)) break;
        jamSelesai = b.jam;
        i++;
      }
      hasil.push({
        jenis: "kosong",
        jamMulai,
        jamSelesai,
        mulai: mulai(jamMulai),
        selesai: selesai(jamSelesai),
      });
    }

    return hasil;
  });
  const hariIni = nomorHari(tanggalLokal());
  const hariAwal = HARI.includes(hariIni) ? hariIni : HARI[0];

  const alamat = (tambahan: Record<string, string>) => `/admin/jadwal?${new URLSearchParams({ kelas: terpilih?.id ?? "", ...tambahan })}`;
  const alamatIsi = (hari: number, mulai: number) => alamat({ hari: String(hari), jam: String(mulai) });
  const ubah = jadwal.find((j) => j.id === sp.ubah);
  const isiHari = Number(sp.hari), isiJam = Number(sp.jam);
  const isi = !ubah && HARI.includes(isiHari) && jam.some((x) => x.jamKe === isiJam) ? { hari: isiHari, jamMulai: isiJam } : undefined;
  // Guru yang sudah nonaktif tetap ditampilkan di jadwal lamanya, supaya operator melihat siapa yang harus diganti
  const guruNonaktif = ubah && !guru.some((g) => g.id === ubah.guruId) ? { id: ubah.guruId, nama: ubah.guru.nama } : undefined;

  const formJadwal = (j: { id?: string; hari: number; jamMulai?: number; jamSelesai?: number; mapelId?: string; guruId?: string }) => <>
    {jam.length === 0 && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">Atur jam pelajaran dulu di menu Pengaturan.</p>}
    <FormAksi aksi={simpanJadwal} kosongkan={!j.id} tombol={j.id ? "Simpan perubahan" : "Tambah jadwal"} gayaTombol="sm:col-span-2 justify-self-start" className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="kelasId" value={terpilih!.id} />
      {j.id && <input type="hidden" name="id" value={j.id} />}
      <label className="sm:col-span-2">Hari
        <select name="hari" className="masukan" defaultValue={j.hari}>{HARI.map((h) => <option key={h} value={h}>{NAMA_HARI[h]}</option>)}</select>
      </label>
      <IsianJam jam={jam} mulai={j.jamMulai} selesai={j.jamSelesai} />
      <label className="sm:col-span-2">Mata pelajaran
        <select name="mapelId" required className="masukan" defaultValue={j.mapelId ?? ""}><option value="" disabled>Pilih mata pelajaran</option>{mapel.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}</select>
      </label>
      <label className="sm:col-span-2">Guru
        <select name="guruId" required className="masukan" defaultValue={j.guruId ?? ""}><option value="" disabled>Pilih guru</option>
          {guruNonaktif && j.id && <option value={guruNonaktif.id}>{guruNonaktif.nama} (nonaktif)</option>}
          {guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}</select>
      </label>
    </FormAksi>
  </>;

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: JADWAL_MAPEL.judul }]} judul={JADWAL_MAPEL.judul} tab={{ daftar: JADWAL_MAPEL.tab, aktif: "/admin/jadwal" }}
        keterangan="Klik pelajaran untuk mengubahnya, atau kotak kosong untuk mengisinya."
        aksi={terpilih && (
          <PanelGeser tombol="Tambah jadwal" judul={`Tambah jadwal ${terpilih.nama}`} keterangan="Jadwal yang bentrok dengan kelas atau guru lain akan ditolak.">
            {formJadwal({ hari: hariAwal })}
          </PanelGeser>
        )} />

      {ubah && (
        <PanelGeser key={ubah.id} terbuka tutupKe={alamat({})} judul={`Ubah ${ubah.mapel.nama}`} keterangan={`Kelas ${terpilih.nama}. Jurnal yang sudah diisi tidak ikut berubah.`}>
          {formJadwal(ubah)}
          <FormAksi aksi={hapusJadwal} tombol="Hapus dari jadwal" varianTombol="bahaya" className="mt-7 grid justify-items-start gap-3 border-t border-slate-200 pt-5"
            konfirmasi={`Hapus ${ubah.mapel.nama} ${NAMA_HARI[ubah.hari]} jam ${ubah.jamMulai}${ubah.jamSelesai > ubah.jamMulai ? ` sampai ${ubah.jamSelesai}` : ""} dari jadwal ${terpilih.nama}?`}>
            <input type="hidden" name="id" value={ubah.id} />
          </FormAksi>
        </PanelGeser>
      )}
      {isi && terpilih && (
        <PanelGeser key={`${isi.hari}-${isi.jamMulai}`} terbuka tutupKe={alamat({})} judul={`Isi ${NAMA_HARI[isi.hari]} jam ${isi.jamMulai}`} keterangan={`Kelas ${terpilih.nama}. Jadwal yang bentrok akan ditolak.`}>
          {formJadwal(isi)}
        </PanelGeser>
      )}

      <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <DeretChip label="Pilih kelas">
          {kelas.map((k) => <ChipFilter key={k.id} href={`/admin/jadwal?kelas=${k.id}`} aktif={k.id === terpilih?.id} jumlah={jumlahJam(k.jadwal)}>{k.nama}</ChipFilter>)}
        </DeretChip>
        {terpilih && <p className="text-[12.5px] text-slate-500">{jumlahJam(jadwal)} jam pelajaran per pekan, {new Set(jadwal.map((j) => j.guruId)).size} guru. {terpilih.waliKelas ? `Wali kelas ${terpilih.waliKelas.nama}.` : "Belum ada wali kelas."}</p>}
      </section>

      {!terpilih && <div className="rounded-xl border border-slate-200 bg-white"><KosongTenang>Tambahkan kelas untuk mulai menyusun jadwal pelajaran.</KosongTenang></div>}
      {terpilih && !jadwal.length && <div className="rounded-xl border border-slate-200 bg-white"><KosongTenang>Kelas {terpilih.nama} belum punya jadwal. Pakai tombol Tambah jadwal.</KosongTenang></div>}

      {terpilih && jadwal.length > 0 && (
        <div className="md:hidden">
          <JadwalHP
            hari={HARI}
            namaHari={NAMA_HARI}
            baris={barisHP}
            hariAwal={hariAwal}
            alamat={alamat({})}
          />
        </div>
      )}

      {terpilih && jadwal.length > 0 && (
        <section aria-label={`Matriks jadwal ${terpilih.nama}`} className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
          <table className="w-full min-w-[980px] table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-[120px] px-4 py-3 text-xs font-semibold text-slate-600">Waktu</th>
                {HARI.map((h) => (
                  <th key={h} className="border-l border-slate-100 px-3 py-3">
                    <span className="flex items-baseline justify-between text-[13px] font-semibold text-slate-900">{NAMA_HARI[h]}
                      <span className="text-xs font-normal text-slate-400">{jumlahJam(jadwal.filter((j) => j.hari === h))} jam</span></span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baris.map((r, ri) => (
                <tr key={ri} className={"jeda" in r ? "border-b border-slate-100 bg-slate-50/80" : "border-b border-slate-100 last:border-0"}>
                  {"jeda" in r ? (
                    <td className="px-4 py-1.5 text-xs text-slate-500 tabular-nums"><span className="block font-medium text-slate-700">Istirahat</span><span className="whitespace-nowrap">{titik(r.jeda[0])}–{titik(r.jeda[1])}</span></td>
                  ) : (
                    <td className="px-4 py-2 align-middle">
                      <p className="text-[13px] font-semibold text-slate-900">Jam {r.jam}</p>
                      <p className="text-xs text-slate-400 tabular-nums">{titik(mulai(r.jam))}–{titik(selesai(r.jam))}</p>
                    </td>
                  )}
                  {HARI.map((h) => {
                    // sel tertutup oleh mapel yang dimulai di baris sebelumnya
                    const tertutup = jadwal.some((x) => x.hari === h && indeksJam(x.jamMulai) < ri && ri <= indeksJam(x.jamSelesai));
                    if (tertutup) return null;
                    if ("jeda" in r) return <td key={h} className="border-l border-slate-100" />;
                    const j = jadwal.find((x) => x.hari === h && x.jamMulai === r.jam);
                    const span = j ? indeksJam(j.jamSelesai) - ri + 1 : 1;
                    return (
                      <td key={h} rowSpan={span} className="h-px border-l border-slate-100 p-1.5 align-top">
                        {j ? (
                          <Link href={alamat({ ubah: j.id })} scroll={false} aria-label={`Ubah ${j.mapel.nama}, ${NAMA_HARI[h]} jam ${j.jamMulai}`}
                            className="flex h-full min-h-12 flex-col rounded-lg border border-slate-200 bg-white p-2 transition-colors hover:border-utama-600 hover:bg-utama-50/40">
                            <span className="flex items-center gap-1.5">
                              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-semibold text-slate-700">{j.mapel.kode || kodeMapel(j.mapel.nama)}</span>
                              <span className="text-xs text-slate-400 tabular-nums">{jpPertemuan(j.jamMulai, j.jamSelesai)} jam</span>
                            </span>
                            <span className="mt-1.5 text-[12.5px] leading-snug font-semibold text-slate-900">{j.mapel.nama}</span>
                            <span className="truncate text-xs text-slate-500">{tanpaGelar(j.guru.nama)}</span>
                            {istirahatDiTengah(istirahat, j.jamMulai, j.jamSelesai).length > 0 && <span className="text-xs text-slate-500">Diselingi istirahat</span>}
                            {!guru.some((g) => g.id === j.guruId) && <span className="text-xs font-medium text-red-700">Guru nonaktif, pilih guru lain</span>}
                          </Link>
                        ) : (
                          <Link href={alamatIsi(h, r.jam)} scroll={false} aria-label={`Isi ${NAMA_HARI[h]} jam ${r.jam}`} className="grid h-full min-h-12 place-items-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400 transition-colors hover:border-utama-600 hover:text-utama-700">Kosong</Link>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
