import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { tanggalTutup } from "@/lib/data-pengaturan";
import { rekapPegawai } from "@/lib/data-rekap-pegawai";
import { bulanDibuka, bulanRekap, bulanSebelum, bulanSesudah } from "@/lib/periode";
import { LABEL_KELOMPOK, validBulan, type BarisRekap } from "@/lib/rekap-pegawai";
import { formatRentang, namaBulan, tanggalLokal } from "@/lib/waktu";
import { FormAksi } from "@/components/form-aksi";
import { Ikon } from "@/components/ikon";
import { ChipFilter, DeretChip, DeretKartuAngka, KartuAngka, KepalaHalaman, KosongTenang, PanelDaftar, PanelGeser, TautanTombol } from "@/components/ui";
import { ambilDariAkun, simpanIsian, simpanTarif } from "./aksi";

export const metadata: Metadata = { title: "Honor & jam mengajar" };

const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const persen = (n: number | null) => (n == null ? null : `${Math.round(n * 100)}%`);
const angka = (n: number) => n.toLocaleString("id-ID");
const JUDUL = "Honor & jam mengajar";

const ABSENSI = [["sakit", "Sakit"], ["izin", "Izin"], ["alpa", "Alpa"], ["dinas", "Dinas luar"], ["cuti", "Cuti"]] as const;
const ISIAN = [["wKamar", "W. kamar"], ["piket", "Piket"], ["pengajaranPondok", "Pengajaran pondok"], ["suratTugas", "Surat tugas"], ["lainLain", "Lain-lain"]] as const;

function FormAngka({ kolom, p, maks }: { kolom: readonly (readonly [keyof BarisRekap, string])[]; p: BarisRekap; maks: number }) {
  return <div className="grid grid-cols-2 gap-4">{kolom.map(([n, l]) => <label key={n}>{l}<input name={n} type="number" inputMode="numeric" min="0" max={maks} className="masukan" defaultValue={(p[n] as number | null) ?? ""} /></label>)}</div>;
}

/** Keterangan kecil di bawah jam seharusnya */
const catatanJam = (p: BarisRekap, berjalan: boolean) => [p.diubah && p.jplSeharusnya !== p.jplJadwal && `jadwal ${p.jplJadwal}`, berjalan && p.kurang && p.jplSampaiKini !== p.jplSeharusnya && `kini ${p.jplSampaiKini}`].filter((x): x is string => !!x);

/** Jam seharusnya mengikuti jadwal selama isiannya kosong, jadi angka jadwal tidak ikut tersimpan. */
function IsianJam({ p, bulan }: { p: BarisRekap; bulan: string }) {
  return (
    <div className="space-y-3 rounded-[10px] border border-slate-200 p-4">
      <label className="block">Jam seharusnya {namaBulan(bulan)}
        <span className="block text-[12.5px] font-normal text-slate-500">{p.jplJadwal ? `Menurut jadwalnya ${p.jplJadwal} jam. Kosongkan untuk mengikuti jadwal.` : "Belum ada jadwalnya. Kosongkan bila tidak ditentukan."}</span>
        <span className="mt-2 flex items-center gap-2.5 text-[13px] font-normal text-slate-500"><input name="jamSeharusnya" type="number" inputMode="numeric" min="0" max="500" className="masukan mt-0! w-28! text-right" defaultValue={p.diubah ? p.jplSeharusnya ?? "" : ""} placeholder={p.jplJadwal ? String(p.jplJadwal) : ""} />jam pelajaran</span>
      </label>
      <fieldset className="space-y-2 text-[13px] text-slate-700">
        <legend className="sr-only">Berlaku untuk</legend>
        {[["bulan", `Hanya ${namaBulan(bulan)}`], ["seterusnya", `Mulai ${namaBulan(bulan)} dan seterusnya`]].map(([nilai, label]) => (
          <label key={nilai} className="flex cursor-pointer items-center gap-2 font-normal"><input type="radio" name="berlaku" value={nilai} defaultChecked={(p.diubah ?? "bulan") === nilai} className="size-4 shrink-0 accent-utama-700" />{label}</label>
        ))}
      </fieldset>
    </div>
  );
}

export default async function HalamanRekapPegawai({ searchParams }: PageProps<"/laporan/pegawai">) {
  const u = await wajibLogin(["KEPALA", "ADMIN"]);
  const admin = u.peran === "ADMIN";
  const sp = await searchParams;
  const hariIni = tanggalLokal(), tutup = await tanggalTutup();
  const kini = bulanRekap(hariIni, tutup);
  const bulan = validBulan(sp.bulan) && sp.bulan <= kini ? sp.bulan : bulanDibuka(hariIni, tutup);
  const [data, akun] = await Promise.all([
    rekapPegawai(bulan),
    admin ? db.pengguna.findMany({ where: { aktif: true }, select: { id: true, nama: true, pegawai: { select: { id: true } } }, orderBy: { nama: "asc" } }) : [],
  ]);
  const semua = data.kelompok.flatMap((k) => k.baris);
  const ganda = semua.filter((p) => p.jplGanda > 0);
  const isi = admin && typeof sp.isi === "string" ? semua.find((p) => p.id === sp.isi) : undefined;
  const belumMasuk = akun.filter((a) => !a.pegawai);

  const hanyaKurang = sp.filter === "kurang";
  const tampil = hanyaKurang ? data.kelompok.map((k) => ({ ...k, baris: k.baris.filter((b) => b.kurang) })).filter((k) => k.baris.length) : data.kelompok;
  const banyakKurang = semua.filter((b) => b.kurang).length;

  const alamat = (b: string, id?: string, kurang = hanyaKurang) => `/laporan/pegawai?bulan=${b}${kurang ? "&filter=kurang" : ""}${id ? `&isi=${id}` : ""}`;
  const sebelum = bulanSebelum(bulan), sesudah = bulanSesudah(bulan);
  const kolomIsian = ISIAN.filter(([n]) => semua.some((p) => p[n] != null));
  const adaKet = semua.some((p) => p.ket);
  const lebar = 15 + kolomIsian.length + (adaKet ? 1 : 0) + (admin ? 1 : 0);
  const tanpaAkun = semua.filter((p) => !p.penggunaId).length;
  const bagian = data.total.jplSampaiKini ? Math.round((data.total.jplTerlaksana * 100) / data.total.jplSampaiKini) : null;
  const panah = "grid size-9 place-items-center rounded-md text-lg leading-none text-slate-500 hover:bg-slate-50 hover:text-slate-900";
  const sel = (n: ReactNode, gaya = "") => <td className={`px-2 py-2 text-right ${gaya}`}>{n == null ? <span className="text-slate-400">–</span> : n}</td>;

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Laporan" }, { label: JUDUL }]} judul={JUDUL}
        keterangan={`Jam pelajaran, honor, dan kehadiran pegawai per bulan. Ditutup setiap ${tutup === 31 ? "akhir bulan" : `tanggal ${tutup}`}.`}
        aksi={<>
          {admin && <PanelGeser tombol="Tarif per jam" ikon="jam" varian="garis" judul="Tarif per jam pelajaran" keterangan={`Berlaku mulai ${namaBulan(bulan)}. Bulan sebelumnya tidak berubah.`}>
            <FormAksi key={`${bulan}-${data.tarif}`} aksi={simpanTarif} className="grid gap-4" gayaTombol="justify-self-start" tombol="Simpan tarif">
              <input type="hidden" name="bulan" value={bulan} />
              <label>Rupiah per jam pelajaran *<input name="rupiah" type="number" inputMode="numeric" min="1" max="1000000" required className="masukan" defaultValue={data.tarif ?? ""} placeholder="Contoh: 11000" /></label>
            </FormAksi>
          </PanelGeser>}
          {semua.length > 0 && <TautanTombol href={`/api/laporan?jenis=pegawai&bulan=${bulan}`} download prefetch={false}><Ikon nama="laporan" className="size-4" />Unduh Excel</TautanTombol>}
        </>} />

      {isi && <PanelGeser key={`${isi.id}-${bulan}`} terbuka tutupKe={alamat(bulan)} judul={isi.nama} keterangan={`${namaBulan(bulan)}, ${formatRentang(data.awal, data.akhir)}`}>
        <FormAksi aksi={simpanIsian} className="mb-7 grid gap-4 border-b border-slate-200 pb-7" gayaTombol="justify-self-start">
          <input type="hidden" name="pegawaiId" value={isi.id} /><input type="hidden" name="bulan" value={bulan} />
          {!isi.penggunaId && <>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">Pegawai ini tidak punya akun, jadi kehadirannya diisi di sini (jumlah hari).</p>
            <FormAngka p={isi} maks={31} kolom={[["kehadiran", "Hadir"], ...ABSENSI]} />
          </>}
          {isi.penggunaId && (isi.jplSeharusnya != null || isi.kelompok === "GURU") && <IsianJam p={isi} bulan={bulan} />}
          <p className="text-[13.5px] font-semibold text-slate-900">Isian tambahan</p>
          <FormAngka p={isi} maks={99999999} kolom={ISIAN} />
          <label>Keterangan<input name="ket" className="masukan" maxLength={200} defaultValue={isi.ket ?? ""} /></label>
        </FormAksi>
        <TautanTombol varian="garis" href={`/admin/pengguna?edit=${isi.id}`}>Ubah data pegawai</TautanTombol>
      </PanelGeser>}

      {!semua.length ? (
        <PanelDaftar>
          <KosongTenang>
            <p className="text-[15px] font-semibold text-slate-900">Belum ada pegawai di rekap</p>
            <p className="mx-auto mt-1 max-w-md">{admin ? "Tempel daftar dari rekapan Excel madrasah, atau mulai dari kepala, guru, dan operator yang sudah punya akun." : "Daftar pegawai disiapkan oleh operator madrasah."}</p>
            {admin && <div className="mt-4 flex flex-wrap items-start justify-center gap-2">
              <TautanTombol varian="garis" href="/admin/pengguna">Buka daftar pegawai</TautanTombol>
              <FormAksi aksi={ambilDariAkun} tombol="Ambil dari semua akun" varianTombol="garis" className="grid gap-2" />
            </div>}
          </KosongTenang>
        </PanelDaftar>
      ) : <>
        {belumMasuk.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <p><b>{belumMasuk.length} akun belum masuk rekap:</b> {belumMasuk.slice(0, 4).map((a) => a.nama).join("; ")}{belumMasuk.length > 4 && `; dan ${belumMasuk.length - 4} lainnya`}</p>
          <FormAksi aksi={ambilDariAkun} tombol="Masukkan ke rekap" varianTombol="garis" className="grid gap-2" />
        </div>}
        <DeretKartuAngka>
          <KartuAngka label="Total honor mengajar" nilai={data.total.gaji == null ? "–" : rp(data.total.gaji)} keterangan={data.tarif == null ? "Tarif per jam belum diatur" : `${angka(data.total.jplJumlah)} jam × ${rp(data.tarif)}`} />
          <KartuAngka label="Jam terlaksana" nilai={data.total.jplTerlaksana} penyebut={data.total.jplSeharusnya} keterangan={bagian == null ? "Belum ada jam yang harus terlaksana" : `${bagian}% dari jam ${data.berjalan ? "yang harinya sudah lewat" : "seharusnya"}`} />
          <KartuAngka label="Jam mengganti" nilai={data.total.jplMengganti} keterangan="Di luar jam seharusnya, tetap dibayar" />
          <KartuAngka label="Guru yang jamnya penuh" nilai={data.total.penuh} penyebut={data.total.guru} keterangan={banyakKurang ? `${banyakKurang} guru masih kurang${data.berjalan ? " sampai kemarin" : ""}` : "Tidak ada yang kurang"} />
        </DeretKartuAngka>

        <PanelDaftar
          alat={<>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <div className="inline-flex items-center self-start rounded-lg border border-slate-200 bg-white p-0.5">
              <Link href={alamat(sebelum)} aria-label={`Bulan ${namaBulan(sebelum)}`} className={panah}>‹</Link>
              <strong className="min-w-36 text-center text-[13px] font-semibold text-slate-900">{namaBulan(bulan)}</strong>
              {sesudah <= kini ? <Link href={alamat(sesudah)} aria-label={`Bulan ${namaBulan(sesudah)}`} className={panah}>›</Link> : <span aria-hidden="true" className="size-9" />}
            </div>
            <span className="text-[12.5px] text-slate-500">{formatRentang(data.awal, data.akhir)}, {data.berjalan && "sudah berjalan "}{data.hariKerja} hari kerja{data.hariLibur > 0 && ` tanpa ${data.hariLibur} hari libur`}</span>
            </div>
            <DeretChip label="Filter pegawai">
              <ChipFilter aktif={!hanyaKurang} jumlah={semua.length} href={alamat(bulan, undefined, false)}>Semua pegawai</ChipFilter>
              <ChipFilter aktif={hanyaKurang} jumlah={banyakKurang} href={alamat(bulan, undefined, true)}>Jam kurang</ChipFilter>
            </DeretChip>
          </>}
          kaki={<span>{data.tarif != null && `Honor = (jam terlaksana + jam mengganti) × ${rp(data.tarif)}. `}Kehadiran yang mengajar dihitung dari jam, pegawai lain dari hari. Jam seharusnya mengikuti jadwal, kecuali diubah operator. {data.berjalan && "Bulan ini belum ditutup. Angka kini adalah jam seharusnya sampai kemarin, dan dipakai untuk menilai persentase serta jam kurang. "}{ganda.length > 0 && `Jam yang tercatat di dua kelas sekaligus dihitung sekali: ${ganda.map((p) => `${p.nama} (${p.jplGanda} jam)`).join(", ")}. `}{tanpaAkun > 0 && `${tanpaAkun} pegawai tanpa akun, kehadirannya diisi operator.`}</span>}>
          {!tampil.length && <KosongTenang>Tidak ada guru yang jamnya kurang{data.berjalan && " sampai kemarin"}.</KosongTenang>}
          {tampil.length > 0 && <>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-[12.5px] tabular-nums">
              <thead className="border-b border-slate-200 text-right text-xs font-semibold text-slate-500 [&_th]:px-2 [&_th]:font-semibold">
                <tr className="[&_th]:pt-3 [&_th]:pb-1">
                  <th rowSpan={2} className="w-9 align-bottom">No</th><th rowSpan={2} className="text-left align-bottom">Nama</th>
                  <th colSpan={5} className="text-center text-slate-700">Jam pelajaran</th><th rowSpan={2} className="align-bottom">Honor mengajar</th>
                  <th colSpan={2} className="text-center text-slate-700">Kehadiran</th><th colSpan={5} className="text-center text-slate-700">Absensi</th>
                  {kolomIsian.map(([n, l]) => <th key={n} rowSpan={2} className="align-bottom">{l}</th>)}
                  {adaKet && <th rowSpan={2} className="text-left align-bottom">Ket.</th>}
                  {admin && <th rowSpan={2}><span className="sr-only">Aksi</span></th>}
                </tr>
                <tr className="[&_th]:pb-2.5">
                  <th>Per pekan</th><th>Seharusnya</th><th>Terlaksana</th><th>Mengganti</th><th>Jumlah</th><th>Hadir</th><th>%</th>
                  {ABSENSI.map(([n, l]) => <th key={n} className="min-w-8">{l}</th>)}
                </tr>
              </thead>
              <tbody>
                {tampil.map((g) => (
                  <Fragment key={g.kelompok}>
                    <tr className="bg-slate-50"><th colSpan={lebar} scope="rowgroup" className="px-3 py-2 text-left text-[12.5px] font-semibold text-slate-900">{LABEL_KELOMPOK[g.kelompok]}<span className="ml-2 font-normal text-slate-500">{g.baris.length} orang</span></th></tr>
                    {g.baris.map((p) => (
                      <tr key={p.id} className="border-t border-slate-100 text-slate-700 hover:bg-slate-50/60">
                        <td className="px-2 py-2 text-right text-slate-400">{p.no}</td>
                        <td className="min-w-44 px-2 py-2"><span className="font-semibold text-slate-900">{p.nama}</span>{(p.jabatan || p.tugasTambahan) && <span className="block text-xs text-slate-500">{[p.jabatan, p.tugasTambahan].filter(Boolean).join(", ")}</span>}</td>
                        {sel(p.jplPekan)}
                        {sel(p.jplSeharusnya == null ? null : <>{p.jplSeharusnya}{catatanJam(p, data.berjalan).map((c) => <span key={c} className="block text-xs whitespace-nowrap text-slate-500">{c}</span>)}</>)}
                        {sel(p.jplTerlaksana, `font-semibold ${p.kurang ? "text-amber-700" : "text-slate-900"}`)}
                        {sel(p.jplMengganti || null)}{sel(p.jplJumlah, "font-semibold text-slate-900")}{sel(p.gaji == null ? null : angka(p.gaji), "font-semibold text-slate-900")}
                        {sel(p.kehadiran == null ? null : `${p.kehadiran} ${p.satuan}`, "whitespace-nowrap")}{sel(persen(p.persen))}
                        {ABSENSI.map(([n]) => <Fragment key={n}>{sel(p[n] || null, n === "alpa" ? "font-semibold text-red-700" : "")}</Fragment>)}
                        {kolomIsian.map(([n]) => <Fragment key={n}>{sel(p[n]?.toLocaleString("id-ID"))}</Fragment>)}
                        {adaKet && <td className="max-w-40 px-2 py-2 text-xs break-words text-slate-500">{p.ket}</td>}
                        {admin && <td className="px-2 py-1.5 text-right"><TautanTombol kecil varian="garis" scroll={false} href={alamat(bulan, p.id)} aria-label={`Ubah ${p.nama}`}>Ubah</TautanTombol></td>}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
              {!hanyaKurang && <tfoot><tr className="border-t border-slate-300 font-semibold text-slate-900">
                <td /><th scope="row" className="px-2 py-3 text-left font-semibold">Total</th><td />
                {[data.total.jplSeharusnya, data.total.jplTerlaksana, data.total.jplMengganti, data.total.jplJumlah, data.total.gaji].map((n, i) => <Fragment key={i}>{sel(n == null ? null : angka(n))}</Fragment>)}
                <td colSpan={lebar - 8} />
              </tr></tfoot>}
            </table>
          </div>

          <div className="lg:hidden">
            {tampil.map((g) => (
              <section key={g.kelompok}>
                <h2 className="bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-900">{LABEL_KELOMPOK[g.kelompok]}<span className="ml-2 font-normal text-slate-500">{g.baris.length} orang</span></h2>
                <ul className="divide-y divide-slate-100">
                  {g.baris.map((p) => {
                    const absen = ABSENSI.filter(([n]) => p[n]).map(([n, l]) => `${p[n]} ${l.toLowerCase()}`).join(", ");
                    const rinci = [p.jplTerlaksana != null && `${p.jplTerlaksana} dari ${p.jplSeharusnya} jam`, p.jplMengganti && `mengganti ${p.jplMengganti} jam`, p.jplGanda > 0 && `${p.jplGanda} jam tercatat di dua kelas sekaligus (dihitung sekali)`, p.hariHadir != null && `hadir ${p.hariHadir} hari`, absen].filter(Boolean).join(", ");
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 text-[13px]">
                          <p className="font-semibold break-words text-slate-900">{p.nama}</p>
                          <p className="text-slate-500">{rinci || "Belum ada catatan"}</p>
                          {p.kurang && <p className="font-medium text-amber-700">Kurang {p.jplSampaiKini! - p.jplTerlaksana!} jam{data.berjalan && " sampai kemarin"}</p>}
                          {p.gaji != null && <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{rp(p.gaji)}</p>}
                        </div>
                        {admin && <TautanTombol varian="garis" className="min-h-11 shrink-0" scroll={false} href={alamat(bulan, p.id)} aria-label={`Ubah ${p.nama}`}>Ubah</TautanTombol>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          </>}
        </PanelDaftar>
      </>}

    </div>
  );
}
