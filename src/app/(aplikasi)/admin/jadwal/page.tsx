import {
  KepalaHalaman, DeretKartuAngka, KartuAngka, DeretChip, ChipFilter, PanelGeser, KosongTenang,
} from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { tanpaGelar } from "@/lib/data-beranda";
import { HARI_SEKOLAH, NAMA_HARI, nomorHari, tanggalLokal } from "@/lib/waktu";
import { FormAksi } from "@/components/form-aksi";
import { hapusJadwal, tambahJadwal } from "./aksi";
import JadwalHP, { type BarisHP } from "./jadwal-hp";

export const metadata: Metadata = { title: "Jadwal Pelajaran" };

const HARI = HARI_SEKOLAH;
const kodeDari = (nama: string) => nama.split(/\s+/).filter((k) => /^[A-Za-z]/.test(k) && !["dan", "&"].includes(k.toLowerCase())).slice(0, 3).map((k) => k[0]).join("").toUpperCase();

export default async function HalamanJadwal({ searchParams }: PageProps<"/admin/jadwal">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const [kelas, mapel, guru, jam] = await Promise.all([
    db.kelas.findMany({ select: { id: true, nama: true, _count: { select: { jadwal: true } }, waliKelas: { select: { nama: true } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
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
  jam.forEach((x, i) => {
    if (i > 0 && jam[i - 1].selesai < x.mulai) baris.push({ jeda: [jam[i - 1].selesai, x.mulai] });
    baris.push({ jam: x.jamKe });
  });
  const indeksJam = (k: number) => baris.findIndex((b) => "jam" in b && b.jam === k);
  const totalMadrasah = kelas.reduce((n, k) => n + k._count.jadwal, 0);
  const terbanyak = Math.max(...kelas.map((k) => k._count.jadwal), 1);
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

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: "Jadwal pelajaran" }]} judul="Jadwal pelajaran"
        keterangan="Jadwal tetap per kelas dan sebaran mengajar guru per pekan."
        aksi={terpilih && (
          <PanelGeser tombol="Tambah jadwal" judul={`Tambah jadwal ${terpilih.nama}`} keterangan="Jadwal yang bentrok dengan kelas atau guru lain akan ditolak.">
            {jam.length === 0 && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">Atur jam pelajaran dulu di menu Pengaturan.</p>}
            <FormAksi aksi={tambahJadwal} tombol="Tambah jadwal" gayaTombol="sm:col-span-2 justify-self-start" className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="kelasId" value={terpilih.id} />
              <label className="sm:col-span-2">Hari
                <select name="hari" className="masukan">{HARI.map((h) => <option key={h} value={h}>{NAMA_HARI[h]}</option>)}</select>
              </label>
              <label>Jam mulai
                <select name="jamMulai" className="masukan">{jam.map((j) => <option key={j.jamKe} value={j.jamKe}>Jam {j.jamKe} ({j.mulai})</option>)}</select>
              </label>
              <label>Jam selesai
                <select name="jamSelesai" className="masukan" defaultValue={jam[1]?.jamKe}>{jam.map((j) => <option key={j.jamKe} value={j.jamKe}>Jam {j.jamKe} ({j.selesai})</option>)}</select>
              </label>
              <label className="sm:col-span-2">Mata pelajaran
                <select name="mapelId" className="masukan">{mapel.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}</select>
              </label>
              <label className="sm:col-span-2">Guru
                <select name="guruId" className="masukan">{guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}</select>
              </label>
            </FormAksi>
          </PanelGeser>
        )} />

      <DeretKartuAngka>
        <KartuAngka label={`Jadwal ${terpilih?.nama ?? "kelas"}`} nilai={jadwal.length} satuan="sesi"
          progres={[{ nilai: (jadwal.length / terbanyak) * 100, nada: "hijau" }]} keterangan="Sesi per pekan" />
        <KartuAngka label="Guru pengampu" nilai={new Set(jadwal.map((j) => j.guruId)).size} satuan="guru" ikon="pengguna"
          keterangan={terpilih?.waliKelas ? `Wali kelas: ${terpilih.waliKelas.nama}` : "Belum ada wali kelas"} />
        <KartuAngka label="Hari terjadwal" nilai={new Set(jadwal.map((j) => j.hari)).size} penyebut={HARI_SEKOLAH.length} ikon="jam" keterangan="Sabtu–Kamis" />
        <KartuAngka label="Total jadwal madrasah" nilai={totalMadrasah} satuan={`sesi · ${kelas.length} kelas`} ikon="jadwal" keterangan="Semua kelas, per pekan" />
      </DeretKartuAngka>

      <section className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
        <DeretChip label="Pilih kelas">
          {kelas.map((k) => <ChipFilter key={k.id} href={`/admin/jadwal?kelas=${k.id}`} aktif={k.id === terpilih?.id} jumlah={k._count.jadwal}>{k.nama}</ChipFilter>)}
        </DeretChip>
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
            hapusJadwal={hapusJadwal}
          />
        </div>
      )}

      {terpilih && jadwal.length > 0 && (
        <section aria-label={`Matriks jadwal ${terpilih.nama}`} className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
          <table className="w-full min-w-[980px] table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-[120px] px-4 py-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Waktu</th>
                {HARI.map((h) => (
                  <th key={h} className="border-l border-slate-100 px-3 py-3">
                    <span className="flex items-baseline justify-between text-[13px] font-semibold text-slate-900">{NAMA_HARI[h]}
                      <span className="text-[11px] font-normal text-slate-400">{jadwal.filter((j) => j.hari === h).length} sesi</span></span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baris.map((r, ri) => (
                <tr key={ri} className={"jeda" in r ? "border-b border-slate-100 bg-slate-50/80" : "border-b border-slate-100 last:border-0"}>
                  {"jeda" in r ? (
                    <td className="px-4 py-1.5 text-[11.5px] text-slate-500 tabular-nums">{r.jeda[0]}–{r.jeda[1]}<span className="ml-1.5">Istirahat</span></td>
                  ) : (
                    <td className="px-4 py-2 align-middle">
                      <p className="text-[13px] font-semibold text-slate-900">Jam {r.jam}</p>
                      <p className="text-[11.5px] text-slate-400 tabular-nums">{mulai(r.jam)}–{selesai(r.jam)}</p>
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
                          <div className="group relative flex h-full min-h-12 flex-col rounded-lg border border-slate-200 bg-white p-2 transition-colors hover:border-slate-300">
                            <span className="flex items-center gap-1.5">
                              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-slate-600">{j.mapel.kode || kodeDari(j.mapel.nama)}</span>
                              <span className="text-[11px] text-slate-400 tabular-nums">{j.jamSelesai - j.jamMulai + 1} JP</span>
                            </span>
                            <p className="mt-1.5 text-[12.5px] leading-snug font-semibold text-slate-900">{j.mapel.nama}</p>
                            <p className="truncate text-[11.5px] text-slate-500">{tanpaGelar(j.guru.nama)}</p>
                            <FormAksi aksi={hapusJadwal} tombol="Hapus" varianTombol="teks" kecil gayaTombol="h-6 px-1.5 text-[11px] text-red-700! hover:bg-red-50"
                              konfirmasi={`Hapus ${j.mapel.nama} ${NAMA_HARI[h]} jam ${j.jamMulai}–${j.jamSelesai}?`}
                              className="absolute top-1.5 right-1.5 flex flex-col items-end opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                              <input type="hidden" name="id" value={j.id} />
                            </FormAksi>
                          </div>
                        ) : (
                          <div className="grid h-full min-h-12 place-items-center rounded-lg border border-dashed border-slate-200 text-[11.5px] text-slate-300">Kosong</div>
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
