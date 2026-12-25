import {
  KepalaHalaman, DeretChip, ChipFilter, PanelDaftar, KotakCari, PanelGeser, PindahHalaman, Tabel, Lencana, KosongTenang, NamaAvatar, TautanTombol,
} from "@/components/ui";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { wajibLogin } from "@/lib/auth";
import { SISWA_KELAS } from "@/lib/menu";
import { db } from "@/lib/db";
import { FormAksi } from "@/components/form-aksi";
import { aksiMassal, imporSiswa, simpanSiswa } from "./aksi";
import { CentangSemua, JumlahTercentang } from "./centang";

export const metadata: Metadata = { title: "Siswa" };

const PER_HALAMAN = 50;
const TANPA_NISN: Prisma.SiswaWhereInput = { OR: [{ nisn: null }, { nisn: "" }] };

export default async function HalamanSiswa({ searchParams }: PageProps<"/admin/siswa">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const kelasId = typeof sp.kelas === "string" ? sp.kelas : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const where: Prisma.SiswaWhereInput = { aktif: kelasId !== "nonaktif" };
  if (kelasId === "tanpa") where.kelasId = null;
  else if (kelasId === "tanpa-nisn") where.AND = TANPA_NISN;
  else if (kelasId && kelasId !== "nonaktif") where.kelasId = kelasId;
  if (q) where.OR = [{ nama: { contains: q, mode: "insensitive" } }, { nis: { contains: q } }, { nisn: { contains: q } }];

  const [kelas, cocok] = await Promise.all([
    db.kelas.findMany({ select: { id: true, nama: true }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
    db.siswa.count({ where }),
  ]);
  const jumlahHalaman = Math.max(1, Math.ceil(cocok / PER_HALAMAN));
  const hal = Math.min(jumlahHalaman, Math.max(1, Math.trunc(Number(sp.hal)) || 1));
  const lewati = (hal - 1) * PER_HALAMAN;

  const [siswa, edit, kelompok, perKelas, tanpaNisn] = await Promise.all([
    db.siswa.findMany({
      where, include: { kelas: { select: { nama: true } } }, skip: lewati, take: PER_HALAMAN,
      orderBy: [{ kelas: { tingkat: "asc" } }, { kelas: { nama: "asc" } }, { nama: "asc" }, { id: "asc" }],
    }),
    typeof sp.edit === "string" ? db.siswa.findUnique({ where: { id: sp.edit } }) : null,
    db.siswa.groupBy({ by: ["aktif", "jk"], _count: { _all: true } }),
    db.siswa.groupBy({ by: ["kelasId"], where: { aktif: true }, _count: { _all: true } }),
    db.siswa.count({ where: { aktif: true, ...TANPA_NISN } }),
  ]);
  const aktif = kelompok.reduce((n, g) => n + (g.aktif ? g._count._all : 0), 0);
  const nonaktif = kelompok.reduce((n, g) => n + (g.aktif ? 0 : g._count._all), 0);
  const laki = kelompok.find((g) => g.aktif && g.jk === "L")?._count._all ?? 0;
  const jumlahKelas = new Map(perKelas.map((g) => [g.kelasId ?? "tanpa", g._count._all]));
  const tanpaKelas = jumlahKelas.get("tanpa") ?? 0;

  const alamat = (tambahan: Record<string, string>) => `/admin/siswa?${new URLSearchParams({ ...(kelasId && { kelas: kelasId }), ...(q && { q }), ...(hal > 1 && { hal: String(hal) }), ...tambahan })}`;
  const urlKelas = (k: string) => `/admin/siswa?${new URLSearchParams({ ...(k && { kelas: k }), ...(q && { q }) })}`;
  const kelasAwal = kelas.some((k) => k.id === kelasId) ? kelasId : "";

  const formSiswa = (s: typeof edit) => (
    <FormAksi key={s?.id ?? "baru"} aksi={simpanSiswa} kosongkan={!s} tombol={s ? "Simpan perubahan" : "Tambah siswa"} gayaTombol="sm:col-span-2 justify-self-start" className="grid gap-4 sm:grid-cols-2">
      {s && <><input type="hidden" name="id" value={s.id} /><input type="hidden" name="kembali" value={alamat({})} /></>}
      <label className="sm:col-span-2">Nama lengkap *<input name="nama" className="masukan" defaultValue={s?.nama} required /></label>
      <label>NIS<input name="nis" className="masukan" defaultValue={s?.nis ?? ""} /></label>
      <label>NISN<input name="nisn" className="masukan" defaultValue={s?.nisn ?? ""} /></label>
      <label>Jenis kelamin *
        <select name="jk" className="masukan" defaultValue={s?.jk ?? "L"}><option value="L">Laki-laki</option><option value="P">Perempuan</option></select>
      </label>
      <label>Kelas
        <select name="kelasId" className="masukan" defaultValue={s?.kelasId ?? kelasAwal}>
          <option value="">Tanpa kelas</option>
          {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
        </select>
      </label>
    </FormAksi>
  );

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: SISWA_KELAS.judul }]} judul={SISWA_KELAS.judul} tab={{ daftar: SISWA_KELAS.tab, aktif: "/admin/siswa" }}
        keterangan={`${aktif} siswa aktif di ${kelas.length} kelas: ${laki} laki-laki dan ${aktif - laki} perempuan.`}
        aksi={<>
          <PanelGeser tombol="Impor Excel" ikon="unggah" varian="garis" judul="Impor siswa dari Excel" keterangan="Siswa yang sudah terdaftar diperbarui, sisanya ditambahkan.">
            <p className="mb-3 text-[13px] text-slate-600">Siapkan kolom berurutan: <b>NIS, NISN, Nama, L/P, Kelas</b>. Blok datanya di Excel, salin (Ctrl+C), lalu tempel di bawah.</p>
            <FormAksi aksi={imporSiswa} kosongkan tombol="Impor" className="space-y-3">
              <textarea aria-label="Data siswa dari Excel" name="data" rows={10} className="masukan font-mono text-xs" placeholder={"NIS\tNISN\tNama\tL/P\tKelas"} />
            </FormAksi>
          </PanelGeser>
          <PanelGeser tombol="Tambah siswa" judul="Tambah siswa">{formSiswa(null)}</PanelGeser>
        </>} />
      {edit && <PanelGeser terbuka tutupKe={alamat({})} judul={`Ubah ${edit.nama}`}>{formSiswa(edit)}</PanelGeser>}

      <PanelDaftar
        alat={<>
          <DeretChip label="Filter kelas">
            <ChipFilter aktif={!kelasId} jumlah={aktif} href={urlKelas("")}>Semua</ChipFilter>
            {kelas.map((k) => <ChipFilter key={k.id} aktif={kelasId === k.id} jumlah={jumlahKelas.get(k.id) ?? 0} href={urlKelas(k.id)}>{k.nama}</ChipFilter>)}
            {(tanpaKelas > 0 || kelasId === "tanpa") && <ChipFilter aktif={kelasId === "tanpa"} jumlah={tanpaKelas} href={urlKelas("tanpa")}>Tanpa kelas</ChipFilter>}
            {(tanpaNisn > 0 || kelasId === "tanpa-nisn") && <ChipFilter aktif={kelasId === "tanpa-nisn"} jumlah={tanpaNisn} href={urlKelas("tanpa-nisn")}>Belum ada NISN</ChipFilter>}
            {(nonaktif > 0 || kelasId === "nonaktif") && <ChipFilter aktif={kelasId === "nonaktif"} jumlah={nonaktif} href={urlKelas("nonaktif")}>Nonaktif</ChipFilter>}
          </DeretChip>
          <KotakCari nilai={q} placeholder="Cari nama siswa, NIS, atau NISN…" tetap={{ kelas: kelasId }} />
        </>}
        kaki={<>
          <span>{cocok ? `Menampilkan ${lewati + 1} sampai ${lewati + siswa.length} dari ${cocok} siswa` : "Tidak ada siswa"}</span>
          <PindahHalaman halaman={hal} jumlah={jumlahHalaman} alamat={(n) => alamat({ hal: String(n) })} />
        </>}>
        <FormAksi aksi={aksiMassal} kosongkan tombol="Terapkan" varianTombol="garis" kecil gayaTombol="h-9" className="group/siswa min-w-0"
          bilah="sticky bottom-0 z-10 flex max-md:hidden max-md:group-has-[input[name=pilih]:checked]/siswa:flex max-md:group-has-[p[role=status]]/siswa:flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 bg-white px-4 py-2.5 text-[12.5px] text-slate-500"
          isi={<>
          <div className="hidden md:block">
            <Tabel lengket>
              <thead><tr><th className="w-10"><CentangSemua /></th><th>Nama siswa</th><th>NIS</th><th>NISN</th><th>L/P</th><th>Kelas</th><th><span className="sr-only">Tindakan</span></th></tr></thead>
              <tbody>
                {!siswa.length && <tr><td colSpan={7}><KosongTenang>Tidak ada siswa yang sesuai dengan filter.</KosongTenang></td></tr>}
                {siswa.map((s) => (
                  <tr key={s.id}>
                    <td><input type="checkbox" name="pilih" value={s.id} aria-label={`Pilih ${s.nama}`} className="size-4 accent-utama-700" /></td>
                    <td><NamaAvatar nama={s.nama} href={`/siswa/${s.id}`} /></td>
                    <td className="font-mono text-[12.5px] text-slate-600">{s.nis || "–"}</td>
                    <td className="font-mono text-[12.5px] text-slate-600">{s.nisn || "–"}</td>
                    <td><span className="text-slate-600">{s.jk}</span></td>
                    <td>{s.kelas ? <Lencana kecil>{s.kelas.nama}</Lencana> : <span className="text-xs text-slate-400">Tanpa kelas</span>}{!s.aktif && <> <Lencana kecil nada="kuning">Nonaktif</Lencana></>}</td>
                    <td className="text-right"><TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: s.id })}>Ubah</TautanTombol></td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          </div>
          <div className="divide-y divide-slate-100 md:hidden">
            {!siswa.length && <KosongTenang>Tidak ada siswa yang sesuai dengan filter.</KosongTenang>}
            {siswa.map((s) => (
              <div key={s.id} className="min-w-0 space-y-3 px-4 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <input type="checkbox" name="pilih" value={s.id} aria-label={`Pilih ${s.nama}`} className="mt-1 size-4 shrink-0 accent-utama-700" />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <NamaAvatar nama={s.nama} href={`/siswa/${s.id}`} />
                      <span className="text-slate-600">{s.jk}</span>
                    </div>
                    <p className="mt-1 break-words text-xs text-slate-500">{[s.nis && `NIS ${s.nis}`, s.nisn && `NISN ${s.nisn}`].filter(Boolean).join(", ") || "NIS belum diisi"}</p>
                    <p className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      {s.kelas ? <Lencana kecil>{s.kelas.nama}</Lencana> : <span className="text-slate-400">Tanpa kelas</span>}
                      {!s.aktif && <Lencana kecil nada="kuning">Nonaktif</Lencana>}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pl-7">
                  <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: s.id })}>Ubah</TautanTombol>
                </div>
              </div>
            ))}
          </div>
          </>}>
          <JumlahTercentang />
          <select aria-label="Tindakan untuk siswa terpilih" name="tujuan" required className="masukan mt-0! w-auto min-w-0 py-1.5 sm:text-[13px]" defaultValue="">
            <option value="">Pilih tindakan</option>
            {kelas.map((k) => <option key={k.id} value={k.id}>Pindahkan ke {k.nama}</option>)}
            <option value="nonaktif">Nonaktifkan (lulus atau pindah)</option>
            <option value="aktif">Aktifkan kembali</option>
          </select>
        </FormAksi>
      </PanelDaftar>
    </div>
  );
}
