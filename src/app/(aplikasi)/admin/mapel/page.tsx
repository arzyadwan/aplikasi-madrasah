import {
  KepalaHalaman, DeretKartuAngka, KartuAngka, DeretChip, ChipFilter, PanelDaftar, KotakCari, PanelGeser, Tabel, Lencana, KosongTenang, TautanTombol, BarProgres,
} from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormAksi } from "@/components/form-aksi";
import { tanpaGelar } from "@/lib/data-beranda";
import { hapusMapel, simpanMapel } from "./aksi";

export const metadata: Metadata = { title: "Mata Pelajaran" };

export default async function HalamanMapel({ searchParams }: PageProps<"/admin/mapel">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const mapel = await db.mapel.findMany({ orderBy: [{ urutan: "asc" }, { nama: "asc" }], include: { jadwal: { select: { guru: { select: { id: true, nama: true } } } } } });
  const edit = typeof sp.edit === "string" ? mapel.find((m) => m.id === sp.edit) : undefined;
  const terjadwal = mapel.filter((m) => m.jadwal.length > 0).length;
  const totalSesi = mapel.reduce((n, m) => n + m.jadwal.length, 0);
  const sesiTerbanyak = Math.max(1, ...mapel.map((m) => m.jadwal.length));
  const berkode = mapel.filter((m) => m.kode).length;
  const filter = sp.filter === "kosong" ? "kosong" : "";
  const dicari = mapel.filter((m) => !q || m.nama.toLowerCase().includes(q) || (m.kode ?? "").toLowerCase().includes(q) || m.jadwal.some((j) => j.guru.nama.toLowerCase().includes(q)));
  const terlihat = filter ? dicari.filter((m) => !m.jadwal.length) : dicari;
  const alamat = (tambahan: Record<string, string>) => `/admin/mapel?${new URLSearchParams({ ...(filter && { filter }), ...(q && { q }), ...tambahan })}`;

  const formMapel = (m: typeof edit) => (
    <FormAksi key={m?.id ?? "baru"} aksi={simpanMapel} kosongkan={!m} tombol={m ? "Simpan perubahan" : "Tambah mapel"} gayaTombol="sm:col-span-2 justify-self-start" className="grid gap-4 sm:grid-cols-2">
      {m && <input type="hidden" name="id" value={m.id} />}
      <label className="sm:col-span-2">Nama mata pelajaran *<input name="nama" className="masukan" defaultValue={m?.nama} required /></label>
      <label>Kode singkat<input name="kode" className="masukan font-mono uppercase" defaultValue={m?.kode ?? ""} placeholder="MTK" /></label>
      <label>Urutan tampil<input name="urutan" type="number" className="masukan" defaultValue={m?.urutan ?? mapel.length + 1} /></label>
    </FormAksi>
  );

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: "Mata pelajaran" }]} judul="Mata pelajaran"
        keterangan="Kelola daftar mata pelajaran, kode singkat, dan urutan tampil pada jadwal."
        aksi={<PanelGeser tombol="Tambah mapel" judul="Tambah mata pelajaran">{formMapel(undefined)}</PanelGeser>} />
      {edit && <PanelGeser terbuka tutupKe={alamat({})} judul={`Ubah ${edit.nama}`}>{formMapel(edit)}</PanelGeser>}

      <DeretKartuAngka>
        <KartuAngka label="Total mata pelajaran" nilai={mapel.length} satuan="mapel" ikon="jurnal" keterangan="Dalam daftar kurikulum" />
        <KartuAngka label="Total sesi jadwal" nilai={totalSesi} satuan="sesi/pekan" progres={[{ nilai: 100, nada: "hijau" }]} keterangan={`Dari ${terjadwal} mapel terjadwal`} />
        <KartuAngka label="Kelengkapan kode" nilai={berkode} penyebut={mapel.length}
          lencana={berkode < mapel.length ? { teks: `${mapel.length - berkode} belum berkode`, nada: "kuning" } : { teks: "Lengkap", nada: "hijau" }}
          keterangan="Kode dipakai pada matriks jadwal" />
        <KartuAngka label="Status penjadwalan" nilai={terjadwal} satuan="aktif terjadwal"
          lencana={mapel.length - terjadwal ? { teks: `${mapel.length - terjadwal} belum dijadwalkan`, nada: "netral" } : undefined}
          keterangan={<TautanTombol varian="teks" kecil className="-ml-3" href={alamat({ filter: "kosong" })}>Lihat mapel tanpa jadwal →</TautanTombol>} />
      </DeretKartuAngka>

      <PanelDaftar
        alat={<>
          <DeretChip label="Filter penjadwalan">
            <ChipFilter href={`/admin/mapel${q ? `?q=${encodeURIComponent(q)}` : ""}`} aktif={!filter} jumlah={dicari.length}>Semua</ChipFilter>
            <ChipFilter href={`/admin/mapel?${new URLSearchParams({ filter: "kosong", ...(q && { q }) })}`} aktif={!!filter} jumlah={dicari.filter((m) => !m.jadwal.length).length}>Belum terjadwal</ChipFilter>
          </DeretChip>
          <KotakCari nilai={q} placeholder="Cari mapel, kode, atau guru…" tetap={{ filter }} />
        </>}
        kaki={<><span className="font-medium text-slate-700">Menampilkan {terlihat.length} mata pelajaran</span><span className="font-medium text-slate-700">{totalSesi} sesi / pekan</span></>}>
        <div className="divide-y divide-slate-100 md:hidden">
          {!terlihat.length && <KosongTenang>Tidak ada mata pelajaran pada daftar ini.</KosongTenang>}
          {terlihat.map((m) => {
            const guru = Array.from(new Map(m.jadwal.map(({ guru }) => [guru.id, tanpaGelar(guru.nama)])).values());
            return (
              <article key={m.id} className="min-w-0 space-y-3 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-900">{m.nama}</p>
                    <p className="mt-0.5 text-xs text-slate-500">Urutan {m.urutan}</p>
                  </div>
                  {m.jadwal.length ? <Lencana nada="hijau">{m.jadwal.length} sesi</Lencana> : <Lencana>0 sesi</Lencana>}
                </div>
                <div className="min-w-0 space-y-1 text-xs text-slate-500">
                  <p className="break-words">{m.kode ? `Kode ${m.kode}` : "Belum ada kode"}{" · "}{guru.length ? guru[0] : "Belum ditetapkan"}{guru.length > 1 ? ` · +${guru.length - 1} lainnya` : ""}</p>
                  {m.jadwal.length ? (
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-500">Beban jadwal: <span className="font-semibold text-slate-900">{m.jadwal.length} sesi <span className="font-normal text-slate-400">/pekan</span></span></p>
                      <BarProgres segmen={[{ nilai: (m.jadwal.length / sesiTerbanyak) * 100, nada: "hijau" }]} />
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <TautanTombol kecil varian="garis" scroll={false} className="min-h-9" href={alamat({ edit: m.id })}>Ubah</TautanTombol>
                  <FormAksi aksi={hapusMapel} tombol="Hapus" varianTombol="bahaya" kecil konfirmasi={`Hapus ${m.nama}?`} gayaTombol="min-h-9" className="flex flex-col items-end gap-1"><input type="hidden" name="id" value={m.id} /></FormAksi>
                </div>
              </article>
            );
          })}
        </div>
        <div className="hidden md:block">
          <Tabel lengket>
          <thead><tr><th className="w-16">Urutan</th><th>Mata pelajaran</th><th>Kode</th><th>Guru pengampu</th><th className="w-44">Beban jadwal</th><th className="text-right">Aksi</th></tr></thead>
          <tbody>
            {!terlihat.length && <tr><td colSpan={6}><KosongTenang>Tidak ada mata pelajaran pada daftar ini.</KosongTenang></td></tr>}
            {terlihat.map((m) => {
              const guru = Array.from(new Map(m.jadwal.map(({ guru }) => [guru.id, tanpaGelar(guru.nama)])).values());
              return (
                <tr key={m.id}>
                  <td className="text-slate-500">{m.urutan}</td>
                  <td className="font-semibold text-slate-900">{m.nama}</td>
                  <td>{m.kode ? <Lencana kecil nada="hijau">{m.kode}</Lencana> : <span className="rounded border border-dashed border-slate-300 px-2 py-0.5 text-[11px] text-slate-400">Belum ada</span>}</td>
                  <td>{guru.length ? <span className="flex flex-wrap items-center gap-1.5">{guru[0]}{guru.length > 1 && <Lencana kecil nada="biru">+{guru.length - 1} lainnya</Lencana>}</span> : <i className="text-slate-400">Belum ditetapkan</i>}</td>
                  <td>{m.jadwal.length ? <div className="space-y-1.5"><span className="text-[12.5px] font-semibold text-slate-900">{m.jadwal.length} sesi <span className="font-normal text-slate-400">/pekan</span></span><BarProgres segmen={[{ nilai: (m.jadwal.length / sesiTerbanyak) * 100, nada: "hijau" }]} /></div>
                    : <Lencana kecil>0 sesi</Lencana>}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: m.id })}>Ubah</TautanTombol>
                      <FormAksi aksi={hapusMapel} tombol="Hapus" varianTombol="bahaya" kecil konfirmasi={`Hapus ${m.nama}?`} className="flex flex-col items-end gap-1"><input type="hidden" name="id" value={m.id} /></FormAksi>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          </Tabel>
        </div>
      </PanelDaftar>
    </div>
  );
}
