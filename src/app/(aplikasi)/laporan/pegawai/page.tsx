import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { rekapPegawai } from "@/lib/data-rekap-pegawai";
import { HONOR_JAM } from "@/lib/menu";
import { LABEL_KELOMPOK, validBulan, type BarisRekap } from "@/lib/rekap-pegawai";
import { NAMA_BULAN, formatTanggal, tambahHari, akhirBulan, tanggalLokal } from "@/lib/waktu";
import { FormAksi } from "@/components/form-aksi";
import { Ikon } from "@/components/ikon";
import { DeretKartuAngka, KartuAngka, KepalaHalaman, KosongTenang, PanelDaftar, PanelGeser, TautanTombol } from "@/components/ui";
import { ambilDariAkun, simpanIsian, simpanTarif } from "./aksi";

export const metadata: Metadata = { title: "Honor & jam mengajar" };

const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const persen = (n: number | null) => (n == null ? null : `${Math.round(n * 100)}%`);
const bulanPanjang = (b: string) => `${NAMA_BULAN[Number(b.slice(5)) - 1]} ${b.slice(0, 4)}`;

const ABSENSI = [["sakit", "Sakit"], ["izin", "Izin"], ["alpa", "Alpa"], ["dinas", "Dinas luar"], ["cuti", "Cuti"]] as const;
const ISIAN = [["wKamar", "W. kamar"], ["piket", "Piket"], ["pengajaranPondok", "Pengajaran pondok"], ["suratTugas", "Surat tugas"], ["lainLain", "Lain-lain"]] as const;

function FormAngka({ kolom, p, maks }: { kolom: readonly (readonly [keyof BarisRekap, string])[]; p: BarisRekap; maks: number }) {
  return <div className="grid grid-cols-2 gap-4">{kolom.map(([n, l]) => <label key={n}>{l}<input name={n} type="number" inputMode="numeric" min="0" max={maks} className="masukan" defaultValue={(p[n] as number | null) ?? ""} /></label>)}</div>;
}

export default async function HalamanRekapPegawai({ searchParams }: PageProps<"/laporan/pegawai">) {
  const u = await wajibLogin(["KEPALA", "ADMIN"]);
  const admin = u.peran === "ADMIN";
  const sp = await searchParams;
  const kini = tanggalLokal().slice(0, 7);
  const bulan = validBulan(sp.bulan) && sp.bulan <= kini ? sp.bulan : kini;
  const [data, akun] = await Promise.all([
    rekapPegawai(bulan),
    admin ? db.pengguna.findMany({ where: { aktif: true }, select: { id: true, nama: true, pegawai: { select: { id: true } } }, orderBy: { nama: "asc" } }) : [],
  ]);
  const semua = data.kelompok.flatMap((k) => k.baris);
  const ganda = semua.filter((p) => p.jplGanda > 0);
  const isi = admin && typeof sp.isi === "string" ? semua.find((p) => p.id === sp.isi) : undefined;
  const belumMasuk = akun.filter((a) => !a.pegawai);

  const alamat = (b: string, id?: string) => `/laporan/pegawai?bulan=${b}${id ? `&isi=${id}` : ""}`;
  const sebelum = tambahHari(`${bulan}-01`, -1).slice(0, 7);
  const sesudah = tambahHari(akhirBulan(`${bulan}-01`), 1).slice(0, 7);
  const kolomIsian = ISIAN.filter(([n]) => semua.some((p) => p[n] != null));
  const adaKet = semua.some((p) => p.ket);
  const lebar = 14 + kolomIsian.length + (adaKet ? 1 : 0) + (admin ? 1 : 0);
  const tanpaAkun = semua.filter((p) => !p.penggunaId).length;
  const panah = "grid size-9 place-items-center rounded-md text-lg leading-none text-slate-500 hover:bg-slate-50 hover:text-slate-900";
  const sel = (n: ReactNode, gaya = "") => <td className={`px-2 py-2 text-right ${gaya}`}>{n == null ? <span className="text-slate-400">–</span> : n}</td>;

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Laporan" }, { label: HONOR_JAM.judul }]} judul={HONOR_JAM.judul} tab={{ daftar: HONOR_JAM.tab, aktif: "/laporan/pegawai" }}
        keterangan="Jam pelajaran, honor, dan kehadiran pegawai per bulan."
        aksi={<>
          {admin && <PanelGeser tombol="Tarif per jam" ikon="jam" varian="garis" judul="Tarif per jam pelajaran" keterangan={`Berlaku mulai ${bulanPanjang(bulan)}. Bulan sebelumnya tidak berubah.`}>
            <FormAksi key={`${bulan}-${data.tarif}`} aksi={simpanTarif} className="grid gap-4" gayaTombol="justify-self-start" tombol="Simpan tarif">
              <input type="hidden" name="bulan" value={bulan} />
              <label>Rupiah per jam pelajaran *<input name="rupiah" type="number" inputMode="numeric" min="1" max="1000000" required className="masukan" defaultValue={data.tarif ?? ""} placeholder="Contoh: 11000" /></label>
            </FormAksi>
          </PanelGeser>}
          {semua.length > 0 && <TautanTombol href={`/api/laporan?jenis=pegawai&bulan=${bulan}`} download prefetch={false}><Ikon nama="laporan" className="size-4" />Unduh Excel</TautanTombol>}
        </>} />

      {isi && <PanelGeser key={`${isi.id}-${bulan}`} terbuka tutupKe={alamat(bulan)} judul={isi.nama} keterangan={`Isian ${bulanPanjang(bulan)}`}>
        <FormAksi aksi={simpanIsian} className="mb-7 grid gap-4 border-b border-slate-200 pb-7" gayaTombol="justify-self-start" tombol="Simpan isian">
          <input type="hidden" name="pegawaiId" value={isi.id} /><input type="hidden" name="bulan" value={bulan} />
          {!isi.penggunaId && <>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">Pegawai ini tidak punya akun, jadi kehadirannya diisi di sini (jumlah hari).</p>
            <FormAngka p={isi} maks={31} kolom={[["kehadiran", "Hadir"], ...ABSENSI]} />
          </>}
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
          <KartuAngka label="Total honor mengajar" ikon="dokumen" nilai={data.total.gaji == null ? "–" : rp(data.total.gaji)} keterangan={data.tarif == null ? "Tarif per jam belum diatur" : `${rp(data.tarif)} per jam pelajaran`} />
          <KartuAngka label="Jam terlaksana" ikon="jam" nilai={data.total.jplTerlaksana} penyebut={data.total.jplSeharusnya} keterangan="Termasuk jam pengganti" />
          <KartuAngka label="Jam pengganti" ikon="guru" nilai={data.total.jplPengganti} keterangan="Jam menggantikan guru lain" />
          <KartuAngka label="Pegawai" ikon="pengguna" nilai={data.total.pegawai} keterangan={tanpaAkun ? `${tanpaAkun} tanpa akun, kehadiran diisi operator` : "Semua terhubung ke akun"} />
        </DeretKartuAngka>

        <PanelDaftar
          alat={<>
            <div className="inline-flex items-center self-start rounded-lg border border-slate-200 bg-white p-0.5">
              <Link href={alamat(sebelum)} aria-label={`Bulan ${bulanPanjang(sebelum)}`} className={panah}>‹</Link>
              <strong className="min-w-36 text-center text-[13px] font-semibold text-slate-900">{bulanPanjang(bulan)}</strong>
              {sesudah <= kini ? <Link href={alamat(sesudah)} aria-label={`Bulan ${bulanPanjang(sesudah)}`} className={panah}>›</Link> : <span aria-hidden="true" className="grid size-9 place-items-center text-lg text-slate-300">›</span>}
            </div>
            <span className="text-[12.5px] text-slate-500">{data.hariKerja} hari kerja, Sabtu sampai Kamis{data.hariLibur > 0 && `, tanpa ${data.hariLibur} hari libur`}{data.berjalan && `. Dihitung sampai ${formatTanggal(data.sampai, false)}`}</span>
          </>}
          kaki={<span>Terlaksana sudah termasuk jam pengganti.{data.tarif != null && ` Honor = jam terlaksana × ${rp(data.tarif)}.`} {ganda.length > 0 && `Jam yang tercatat di dua kelas sekaligus dihitung sekali: ${ganda.map((p) => `${p.nama} (${p.jplGanda} jam)`).join(", ")}. `}Persentase kehadiran dibagi {data.hariKerja} hari kerja. Guru dihitung alpa hanya pada hari mengajarnya.</span>}>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-[12.5px] tabular-nums">
              <thead className="border-b border-slate-200 text-right text-[11.5px] font-semibold text-slate-500 [&_th]:px-2 [&_th]:font-semibold">
                <tr className="[&_th]:pt-3 [&_th]:pb-1">
                  <th rowSpan={2} className="w-9 align-bottom">No</th><th rowSpan={2} className="text-left align-bottom">Nama</th>
                  <th colSpan={4} className="text-center text-slate-700">Jam pelajaran</th><th rowSpan={2} className="align-bottom">Honor mengajar</th>
                  <th colSpan={2} className="text-center text-slate-700">Kehadiran</th><th colSpan={5} className="text-center text-slate-700">Absensi</th>
                  {kolomIsian.map(([n, l]) => <th key={n} rowSpan={2} className="align-bottom">{l}</th>)}
                  {adaKet && <th rowSpan={2} className="text-left align-bottom">Ket.</th>}
                  {admin && <th rowSpan={2}><span className="sr-only">Aksi</span></th>}
                </tr>
                <tr className="[&_th]:pb-2.5">
                  <th>Per pekan</th><th>Seharusnya</th><th>Terlaksana</th><th>Pengganti</th><th>Hadir</th><th>%</th>
                  {ABSENSI.map(([n, l]) => <th key={n} className="min-w-8">{l}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.kelompok.map((g) => (
                  <Fragment key={g.kelompok}>
                    <tr className="bg-slate-50"><th colSpan={lebar} scope="rowgroup" className="px-3 py-2 text-left text-[12.5px] font-semibold text-slate-900">{LABEL_KELOMPOK[g.kelompok]}<span className="ml-2 font-normal text-slate-500">{g.baris.length} orang</span></th></tr>
                    {g.baris.map((p) => (
                      <tr key={p.id} className="border-t border-slate-100 text-slate-700 hover:bg-slate-50/60">
                        <td className="px-2 py-2 text-right text-slate-400">{p.no}</td>
                        <td className="min-w-44 px-2 py-2"><span className="font-semibold text-slate-900">{p.nama}</span>{(p.jabatan || p.tugasTambahan) && <span className="block text-[11.5px] text-slate-500">{[p.jabatan, p.tugasTambahan].filter(Boolean).join(", ")}</span>}</td>
                        {sel(p.jplPekan)}{sel(p.jplSeharusnya)}
                        {sel(p.jplTerlaksana, p.jplTerlaksana != null && p.jplTerlaksana < (p.jplSeharusnya ?? 0) ? "font-semibold text-amber-700" : "font-semibold text-slate-900")}
                        {sel(p.jplPengganti || null)}{sel(p.gaji == null ? null : p.gaji.toLocaleString("id-ID"), "font-semibold text-slate-900")}
                        {sel(p.kehadiran)}{sel(persen(p.persen))}
                        {ABSENSI.map(([n]) => <Fragment key={n}>{sel(p[n] || null, n === "alpa" ? "font-semibold text-red-700" : "")}</Fragment>)}
                        {kolomIsian.map(([n]) => <Fragment key={n}>{sel(p[n]?.toLocaleString("id-ID"))}</Fragment>)}
                        {adaKet && <td className="max-w-40 px-2 py-2 text-[11.5px] break-words text-slate-500">{p.ket}</td>}
                        {admin && <td className="px-2 py-1.5 text-right"><TautanTombol kecil varian="garis" scroll={false} href={alamat(bulan, p.id)} aria-label={`Isi tambahan ${p.nama}`}>Isi tambahan</TautanTombol></td>}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-slate-300 font-semibold text-slate-900">
                <td /><th scope="row" className="px-2 py-3 text-left font-semibold">Total</th><td />
                {sel(data.total.jplSeharusnya)}{sel(data.total.jplTerlaksana)}{sel(data.total.jplPengganti)}{sel(data.total.gaji?.toLocaleString("id-ID"))}
                <td colSpan={lebar - 7} />
              </tr></tfoot>
            </table>
          </div>

          <div className="lg:hidden">
            {data.kelompok.map((g) => (
              <section key={g.kelompok}>
                <h2 className="bg-slate-50 px-4 py-2 text-[13px] font-semibold text-slate-900">{LABEL_KELOMPOK[g.kelompok]}<span className="ml-2 font-normal text-slate-500">{g.baris.length} orang</span></h2>
                <ul className="divide-y divide-slate-100">
                  {g.baris.map((p) => {
                    const absen = ABSENSI.filter(([n]) => p[n]).map(([n, l]) => `${p[n]} ${l.toLowerCase()}`).join(", ");
                    const rinci = [p.jplTerlaksana != null && `${p.jplTerlaksana} dari ${p.jplSeharusnya} jam`, p.jplGanda > 0 && `${p.jplGanda} jam tercatat di dua kelas sekaligus (dihitung sekali)`, p.kehadiran != null && `hadir ${p.kehadiran} hari`, absen].filter(Boolean).join(", ");
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 text-[13px]">
                          <p className="font-semibold break-words text-slate-900">{p.nama}</p>
                          <p className="text-slate-500">{rinci || "Belum ada catatan"}</p>
                          {p.gaji != null && <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{rp(p.gaji)}</p>}
                        </div>
                        {admin && <TautanTombol varian="garis" className="min-h-11 shrink-0" scroll={false} href={alamat(bulan, p.id)} aria-label={`Isi tambahan ${p.nama}`}>Isi tambahan</TautanTombol>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </PanelDaftar>
      </>}

    </div>
  );
}
