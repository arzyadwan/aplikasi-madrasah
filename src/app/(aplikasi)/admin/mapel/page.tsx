import {
  KepalaHalaman, DeretChip, ChipFilter, PanelDaftar, KotakCari, PanelGeser, Tabel, Lencana, KosongTenang, TautanTombol, BarProgres,
} from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { JADWAL_MAPEL } from "@/lib/menu";
import { db } from "@/lib/db";
import { FormAksi } from "@/components/form-aksi";
import { jpPertemuan } from "@/lib/jam-mengajar";
import { kodeMapel } from "@/lib/mapel-pengganti";
import { tanpaGelar } from "@/lib/data-beranda";
import { hapusMapel, simpanMapel } from "./aksi";

export const metadata: Metadata = { title: "Mata Pelajaran" };

export default async function HalamanMapel({ searchParams }: PageProps<"/admin/mapel">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const mapel = (await db.mapel.findMany({ orderBy: [{ urutan: "asc" }, { nama: "asc" }], include: { jadwal: { select: { jamMulai: true, jamSelesai: true, guru: { select: { id: true, nama: true } } } } } }))
    .map((m) => ({ ...m, jam: m.jadwal.reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0) }));
  const edit = typeof sp.edit === "string" ? mapel.find((m) => m.id === sp.edit) : undefined;
  const totalJam = mapel.reduce((n, m) => n + m.jam, 0);
  const jamTerbanyak = Math.max(1, ...mapel.map((m) => m.jam));
  const filter = sp.filter === "kosong" ? sp.filter : "";
  const dicari = mapel.filter((m) => !q || m.nama.toLowerCase().includes(q) || (m.kode ?? "").toLowerCase().includes(q) || m.jadwal.some((j) => j.guru.nama.toLowerCase().includes(q)));
  const tanpaJadwal = dicari.filter((m) => !m.jadwal.length);
  const terlihat = filter === "kosong" ? tanpaJadwal : dicari;
  const alamat = (tambahan: Record<string, string>) => `/admin/mapel?${new URLSearchParams({ ...(filter && { filter }), ...(q && { q }), ...tambahan })}`;

  const formMapel = (m: typeof edit) => (
    <FormAksi key={m?.id ?? "baru"} aksi={simpanMapel} kosongkan={!m} tombol={m ? "Simpan perubahan" : "Tambah mapel"} gayaTombol="sm:col-span-2 justify-self-start" className="grid gap-4 sm:grid-cols-2">
      {m && <input type="hidden" name="id" value={m.id} />}
      <label className="sm:col-span-2">Nama mata pelajaran *<input name="nama" className="masukan" defaultValue={m?.nama} required /></label>
      <label>Singkatan<input name="kode" className="masukan" maxLength={10} defaultValue={m?.kode ?? ""} placeholder={m ? kodeMapel(m.nama) : "Terisi sendiri"} /></label>
      <label>Urutan tampil<input name="urutan" type="number" className="masukan" defaultValue={m?.urutan ?? mapel.length + 1} /></label>
    </FormAksi>
  );

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: JADWAL_MAPEL.judul }]} judul={JADWAL_MAPEL.judul} tab={{ daftar: JADWAL_MAPEL.tab, aktif: "/admin/mapel" }}
        keterangan="Daftar mata pelajaran, singkatannya di jadwal, dan jumlah jam pelajarannya."
        aksi={<PanelGeser tombol="Tambah mapel" judul="Tambah mata pelajaran">{formMapel(undefined)}</PanelGeser>} />
      {edit && <PanelGeser terbuka tutupKe={alamat({})} judul={`Ubah ${edit.nama}`}>{formMapel(edit)}</PanelGeser>}

      <PanelDaftar
        alat={<>
          <DeretChip label="Filter penjadwalan">
            <ChipFilter href={`/admin/mapel${q ? `?q=${encodeURIComponent(q)}` : ""}`} aktif={!filter} jumlah={dicari.length}>Semua</ChipFilter>
            {(tanpaJadwal.length > 0 || filter === "kosong") && <ChipFilter href={alamat({ filter: "kosong" })} aktif={filter === "kosong"} jumlah={tanpaJadwal.length}>Belum terjadwal</ChipFilter>}
          </DeretChip>
          <KotakCari nilai={q} placeholder="Cari mapel, singkatan, atau guru…" tetap={{ filter }} />
        </>}
        kaki={<span>Menampilkan {terlihat.length} dari {mapel.length} mata pelajaran, {totalJam} jam pelajaran per pekan</span>}>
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
                  {m.jadwal.length ? <Lencana nada="hijau">{m.jam} jam</Lencana> : <Lencana>Belum terjadwal</Lencana>}
                </div>
                <div className="min-w-0 space-y-1 text-xs text-slate-500">
                  <p className="break-words">Singkatan {m.kode || kodeMapel(m.nama)}, {guru.length ? guru[0] : "guru belum ditetapkan"}{guru.length > 1 ? ` dan ${guru.length - 1} lainnya` : ""}</p>
                  {m.jadwal.length ? (
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-500"><span className="font-semibold text-slate-900">{m.jam} jam</span> per pekan</p>
                      <BarProgres segmen={[{ nilai: (m.jam / jamTerbanyak) * 100, nada: "hijau" }]} />
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <TautanTombol kecil varian="garis" scroll={false} className="min-h-9" href={alamat({ edit: m.id })}>Ubah</TautanTombol>
                  <FormAksi aksi={hapusMapel} tombol="Hapus" varianTombol="garis" kecil konfirmasi={`Hapus ${m.nama}?`} gayaTombol="min-h-9" className="flex flex-col items-end gap-1"><input type="hidden" name="id" value={m.id} /></FormAksi>
                </div>
              </article>
            );
          })}
        </div>
        <div className="hidden md:block">
          <Tabel lengket>
          <thead><tr><th className="w-16">Urutan</th><th>Mata pelajaran</th><th>Singkatan</th><th>Guru pengampu</th><th className="w-44">Jam pelajaran</th><th><span className="sr-only">Tindakan</span></th></tr></thead>
          <tbody>
            {!terlihat.length && <tr><td colSpan={6}><KosongTenang>Tidak ada mata pelajaran pada daftar ini.</KosongTenang></td></tr>}
            {terlihat.map((m) => {
              const guru = Array.from(new Map(m.jadwal.map(({ guru }) => [guru.id, tanpaGelar(guru.nama)])).values());
              return (
                <tr key={m.id}>
                  <td className="text-slate-500">{m.urutan}</td>
                  <td className="font-semibold text-slate-900">{m.nama}</td>
                  <td><Lencana kecil>{m.kode || kodeMapel(m.nama)}</Lencana></td>
                  <td>{guru.length ? <span className="flex flex-wrap items-center gap-1.5">{guru[0]}{guru.length > 1 && <Lencana kecil nada="biru">+{guru.length - 1} lainnya</Lencana>}</span> : <i className="text-slate-400">Belum ditetapkan</i>}</td>
                  <td>{m.jadwal.length ? <div className="space-y-1.5"><span className="text-[12.5px] font-semibold text-slate-900">{m.jam} jam <span className="font-normal text-slate-500">per pekan</span></span><BarProgres segmen={[{ nilai: (m.jam / jamTerbanyak) * 100, nada: "hijau" }]} /></div>
                    : <Lencana kecil>Belum terjadwal</Lencana>}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: m.id })}>Ubah</TautanTombol>
                      <FormAksi aksi={hapusMapel} tombol="Hapus" varianTombol="garis" kecil konfirmasi={`Hapus ${m.nama}?`} className="flex flex-col items-end gap-1"><input type="hidden" name="id" value={m.id} /></FormAksi>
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
