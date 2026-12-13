import {
  KepalaHalaman, DeretKartuAngka, KartuAngka, DeretChip, ChipFilter, PanelGeser, Lencana, KosongTenang, TautanTombol, BarProgres, Avatar,
} from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormAksi } from "@/components/form-aksi";
import { hapusKelas, simpanKelas } from "./aksi";

export const metadata: Metadata = { title: "Kelas" };

export default async function HalamanKelas({ searchParams }: PageProps<"/admin/kelas">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const [kelas, guru, jk] = await Promise.all([
    db.kelas.findMany({
      orderBy: [{ tingkat: "asc" }, { nama: "asc" }],
      include: { waliKelas: { select: { nama: true } }, _count: { select: { siswa: { where: { aktif: true } }, jadwal: true } } },
    }),
    db.pengguna.findMany({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    db.siswa.groupBy({ by: ["kelasId", "jk"], where: { aktif: true }, _count: { _all: true } }),
  ]);
  const edit = typeof sp.edit === "string" ? kelas.find((k) => k.id === sp.edit) : undefined;
  const lakiDi = (id: string) => jk.find((g) => g.kelasId === id && g.jk === "L")?._count._all ?? 0;

  const tingkat = [...new Set(kelas.map((k) => k.tingkat))];
  const pilihan = tingkat.find((t) => String(t) === sp.tingkat);
  const terlihat = pilihan ? kelas.filter((k) => k.tingkat === pilihan) : kelas;
  const siswa = kelas.reduce((n, k) => n + k._count.siswa, 0);
  const terbanyak = Math.max(1, ...kelas.map((k) => k._count.siswa));
  const wali = kelas.filter((k) => k.waliKelasId).length;
  const totalJadwal = kelas.reduce((n, k) => n + k._count.jadwal, 0);
  const alamat = (tambahan: Record<string, string>) => `/admin/kelas?${new URLSearchParams({ ...(pilihan && { tingkat: String(pilihan) }), ...tambahan })}`;

  const formKelas = (k: typeof edit) => (
    <FormAksi key={k?.id ?? "baru"} aksi={simpanKelas} kosongkan={!k} tombol={k ? "Simpan perubahan" : "Tambah kelas"} gayaTombol="sm:col-span-2 justify-self-start" className="grid gap-4 sm:grid-cols-2">
      {k && <input type="hidden" name="id" value={k.id} />}
      <label>Nama kelas *<input name="nama" className="masukan" defaultValue={k?.nama} placeholder="VII A" required /></label>
      <label>Tingkat *<input name="tingkat" type="number" min={1} max={12} className="masukan" defaultValue={k?.tingkat ?? 7} required /></label>
      <label className="sm:col-span-2">Wali kelas
        <select name="waliKelasId" className="masukan" defaultValue={k?.waliKelasId ?? ""}>
          <option value="">— belum ada —</option>
          {guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
        </select>
      </label>
    </FormAksi>
  );

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: "Kelas" }]} judul="Kelas"
        keterangan="Kelola rombongan belajar, wali kelas, dan distribusi siswa."
        aksi={<PanelGeser tombol="Tambah kelas" judul="Tambah kelas">{formKelas(undefined)}</PanelGeser>} />
      {edit && <PanelGeser terbuka tutupKe={alamat({})} judul={`Ubah kelas ${edit.nama}`}>{formKelas(edit)}</PanelGeser>}

      <DeretKartuAngka>
        <KartuAngka label="Total rombel" nilai={kelas.length} satuan="kelas" ikon="kelas"
          keterangan={tingkat.map((t) => `Tingkat ${t} (${kelas.filter((k) => k.tingkat === t).length})`).join(" · ")} />
        <KartuAngka label="Total siswa" nilai={siswa} satuan="siswa" progres={[{ nilai: 100, nada: "hijau" }]}
          keterangan={`Rata-rata ${kelas.length ? (Math.round((siswa / kelas.length) * 10) / 10).toLocaleString("id-ID") : 0} siswa / kelas`} />
        <KartuAngka label="Wali kelas terisi" nilai={wali} penyebut={kelas.length}
          lencana={wali === kelas.length ? { teks: "100% lengkap", nada: "hijau" } : { teks: `${kelas.length - wali} belum ada`, nada: "kuning" }}
          keterangan={wali === kelas.length ? "Semua rombel memiliki wali kelas" : `${kelas.length - wali} kelas belum memiliki wali`} />
        <KartuAngka label="Total jadwal aktif" nilai={totalJadwal} satuan="sesi" ikon="jadwal" keterangan="Sesi per pekan, semua kelas" />
      </DeretKartuAngka>

      <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <DeretChip label="Filter tingkat">
          <ChipFilter href="/admin/kelas" aktif={!pilihan} jumlah={kelas.length}>Semua</ChipFilter>
          {tingkat.map((t) => <ChipFilter key={t} href={`/admin/kelas?tingkat=${t}`} aktif={pilihan === t} jumlah={kelas.filter((k) => k.tingkat === t).length}>Tingkat {t}</ChipFilter>)}
        </DeretChip>
        <p className="text-xs text-slate-500">Urut tingkat & nama</p>
      </section>

      <section aria-label="Daftar rombongan belajar" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {!terlihat.length && <div className="col-span-full rounded-xl border border-slate-200 bg-white"><KosongTenang>Belum ada kelas.</KosongTenang></div>}
        {terlihat.map((k) => {
          const l = lakiDi(k.id);
          return (
            <article key={k.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-xl font-bold text-slate-900">{k.nama}</h2>
                  <Lencana kecil>Tingkat {k.tingkat}</Lencana>
                </div>
                <div className="flex gap-1.5">
                  <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: k.id })}>Ubah</TautanTombol>
                  <FormAksi aksi={hapusKelas} tombol="Hapus" varianTombol="bahaya" kecil konfirmasi={`Hapus kelas ${k.nama}?`} className="flex flex-col items-end gap-1"><input type="hidden" name="id" value={k.id} /></FormAksi>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
                {k.waliKelas ? <Avatar nama={k.waliKelas.nama} /> : <span className="grid size-8 place-items-center rounded-full border border-dashed border-slate-300 text-xs text-slate-400">?</span>}
                <div className="min-w-0">
                  <p className="text-[11.5px] text-slate-400">Wali kelas</p>
                  <p className="truncate text-[13px] font-medium text-slate-900">{k.waliKelas?.nama ?? "Belum ditetapkan"}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <Link href={`/admin/siswa?kelas=${k.id}`} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-slate-200">
                  <p className="flex justify-between text-[11.5px] text-slate-500">Siswa <b className="text-slate-900 tabular-nums">{k._count.siswa}</b></p>
                  <div className="mt-2"><BarProgres segmen={[{ nilai: (k._count.siswa / terbanyak) * 100, nada: "hijau" }]} /></div>
                  <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">{l} L · {k._count.siswa - l} P</p>
                </Link>
                <Link href={`/admin/jadwal?kelas=${k.id}`} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-slate-200">
                  <p className="text-[11.5px] text-slate-500">Jadwal</p>
                  <p className="mt-1 text-[13px] text-slate-500"><b className="font-display text-lg text-slate-900 tabular-nums">{k._count.jadwal}</b> sesi/minggu</p>
                  <p className="text-[11.5px] font-medium text-utama-700">Lihat jadwal →</p>
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
