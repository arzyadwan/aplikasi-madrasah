import type { Metadata } from "next";
import { Suspense } from "react";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { liburTanggal } from "@/lib/data-libur";
import { TandaLibur } from "@/components/tanda-libur";
import { formatTanggal, keDbDate, nomorHari, tanggalLokal, validTanggal, ZONA } from "@/lib/waktu";
import { LABEL_STATUS_GURU } from "@/lib/tipe";
import { dicatatOperator, STATUS_CATATAN } from "@/lib/catat-absen";
import { FormAksi } from "@/components/form-aksi";
import { ChipFilter, DeretChip, KepalaHalaman, KosongTenang, Lencana, NamaAvatar, Panel, PanelGeser, PemilihTanggal, Tabel, TautanTombol } from "@/components/ui";
import { catatTidakMasuk, hapusCatatan } from "./aksi";

export const metadata: Metadata = { title: "Kehadiran pegawai" };

export default async function HalamanKehadiranGuru({ searchParams }: PageProps<"/kepala/guru">) {
  const u = await wajibLogin(["KEPALA", "ADMIN"]);
  const operator = u.peran === "ADMIN";
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const tanggal = validTanggal(sp.tanggal) && sp.tanggal <= hariIni ? sp.tanggal : hariIni;

  const [semua, absen, jadwal, pertemuan, libur] = await Promise.all([
    db.pengguna.findMany({ where: { aktif: true }, select: { id: true, nama: true, peran: true }, orderBy: { nama: "asc" } }),
    db.absensiGuru.findMany({ where: { tanggal: keDbDate(tanggal) } }),
    db.jadwal.groupBy({ by: ["guruId"], where: { hari: nomorHari(tanggal) }, _count: true }),
    db.pertemuan.groupBy({ by: ["guruId"], where: { tanggal: keDbDate(tanggal) }, _count: true }),
    liburTanggal(tanggal),
  ]);
  const petaAbsen = new Map(absen.map((a) => [a.penggunaId, a]));
  // Saat libur yang tampil hanya jurnal yang terlanjur diisi
  const petaJadwal = new Map((libur ? pertemuan : jadwal).map((j) => [j.guruId, j._count]));
  const petaJurnal = new Map(pertemuan.map((p) => [p.guruId, p._count]));
  const jam = (d: Date) => new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(d);

  const belumAbsen = libur ? "Libur" : tanggal === hariIni ? "Belum absen" : "Tidak absen";
  const saringan = [
    { id: "", label: "Semua", cocok: () => true },
    { id: "belum", label: belumAbsen, cocok: (id: string) => !petaAbsen.has(id) },
    { id: "hadir", label: "Hadir", cocok: (id: string) => petaAbsen.get(id)?.status === "HADIR" },
    { id: "tidak-masuk", label: "Tidak masuk", cocok: (id: string) => petaAbsen.has(id) && petaAbsen.get(id)!.status !== "HADIR" },
    { id: "luar", label: "Luar area", cocok: (id: string) => petaAbsen.get(id)?.dalamRadius === false },
  ];
  const pilihan = saringan.find((f) => f.id === sp.status) ?? saringan[0];
  // Yang perlu ditindaklanjuti di atas: belum absen, lalu di luar area, lalu tidak masuk, terakhir yang hadir
  const urutan = (id: string) => { const a = petaAbsen.get(id); return !a ? 0 : a.dalamRadius === false ? 1 : a.status !== "HADIR" ? 2 : 3; };
  const pengguna = semua.filter((g) => pilihan.cocok(g.id)).sort((a, b) => urutan(a.id) - urutan(b.id));
  const sudahAbsen = semua.filter((g) => petaAbsen.has(g.id)).length;
  const alamat = (tambahan: Record<string, string> = {}) => `/kepala/guru?${new URLSearchParams({ tanggal, ...(pilihan.id && { status: pilihan.id }), ...tambahan })}`;

  // Operator hanya bisa mencatat yang belum absen, atau memperbaiki catatannya sendiri
  const bolehCatat = (id: string) => { const a = petaAbsen.get(id); return operator && (!a || dicatatOperator(a.idKlien)); };
  const dicatat = semua.find((g) => g.id === sp.catat && bolehCatat(g.id));
  const catatan = dicatat && petaAbsen.get(dicatat.id);
  const tombolCatat = (id: string) => bolehCatat(id) &&
    <TautanTombol kecil varian="garis" scroll={false} href={alamat({ catat: id })}>{petaAbsen.has(id) ? "Ubah" : "Catat izin"}</TautanTombol>;

  return (
    <div className="space-y-4">
      <KepalaHalaman judul="Kehadiran pegawai" samping={<TandaLibur tanggal={tanggal} />} jejak={[{ label: "Hari ini" }, { label: "Kehadiran pegawai" }]}
        keterangan={`${formatTanggal(tanggal)}, ${sudahAbsen} dari ${semua.length} sudah absen`}
        aksi={<Suspense><PemilihTanggal nilai={tanggal} maks={hariIni} hariIni={hariIni} /></Suspense>} />
      {dicatat && (
        <PanelGeser terbuka tutupKe={alamat()} judul={dicatat.nama} keterangan={`Tidak masuk pada ${formatTanggal(tanggal)}`}>
          <FormAksi aksi={catatTidakMasuk} tombol="Simpan catatan" className="space-y-4">
            <input type="hidden" name="penggunaId" value={dicatat.id} />
            <input type="hidden" name="tanggal" value={tanggal} />
            <fieldset>
              <legend className="mb-1.5 text-[12.5px] font-medium text-slate-700">Alasan</legend>
              <div className="grid grid-cols-2 gap-2">
                {STATUS_CATATAN.map((s) => (
                  <label key={s} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 has-checked:border-utama-600 has-checked:bg-utama-50">
                    <input type="radio" name="status" value={s} required defaultChecked={catatan?.status === s} className="size-4 accent-utama-700" />{LABEL_STATUS_GURU[s]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block">Keterangan
              <textarea name="keterangan" rows={3} maxLength={300} required className="masukan" defaultValue={catatan?.keterangan ?? ""} placeholder="Contoh: demam, kabar lewat telepon pagi ini" />
            </label>
          </FormAksi>
          {catatan ? (
            <FormAksi aksi={hapusCatatan} tombol="Hapus catatan" varianTombol="bahaya" className="mt-6 space-y-3 border-t border-slate-200 pt-5"
              konfirmasi={`Hapus catatan ${LABEL_STATUS_GURU[catatan.status].toLowerCase()} untuk ${dicatat.nama}?`}>
              <input type="hidden" name="id" value={catatan.id} />
              <input type="hidden" name="tanggal" value={tanggal} />
              <p className="text-[12.5px] text-slate-500">Setelah dihapus, pegawai ini bisa absen sendiri lagi dari HP.</p>
            </FormAksi>
          ) : <p className="mt-4 text-[12.5px] text-slate-500">Absen hadir tetap harus dikirim pegawai sendiri karena butuh lokasi dan foto.</p>}
        </PanelGeser>
      )}
      <Panel judul={<DeretChip label="Saring kehadiran">
        {saringan.map((f) => <ChipFilter key={f.id} aktif={f.id === pilihan.id} jumlah={semua.filter((g) => f.cocok(g.id)).length}
          href={`/kepala/guru?${new URLSearchParams({ tanggal, ...(f.id && { status: f.id }) })}`}>{f.label}</ChipFilter>)}
      </DeretChip>} tanpaPadding>
        <div className="divide-y divide-slate-100 md:hidden">
          {!pengguna.length && <KosongTenang>Tidak ada pegawai pada saringan ini.</KosongTenang>}
          {pengguna.map((g) => {
            const a = petaAbsen.get(g.id);
            const j = petaJadwal.get(g.id) ?? 0;
            return (
              <article key={g.id} className="min-w-0 space-y-3 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <NamaAvatar nama={g.nama} href={`/pegawai/${g.id}`} />
                  {a ? (
                    <Lencana nada={a.status === "HADIR" ? "hijau" : a.status === "IZIN" ? "kuning" : "biru"}>
                      {LABEL_STATUS_GURU[a.status]}
                    </Lencana>
                  ) : <span className="whitespace-nowrap"><Lencana nada={libur ? "netral" : "merah"}>{belumAbsen}</Lencana></span>}
                </div>
                <div className="min-w-0 space-y-1 text-xs text-slate-500">
                  {a?.keterangan && <p className="break-words">{a.keterangan}</p>}
                  <p>
                    {a && dicatatOperator(a.idKlien) ? "Dicatat operator" : "Jam absen"}: {a ? jam(a.waktuMasuk) : "–"}
                    {a?.diisiDiPerangkat && a.dibuatPada.getTime() - a.diisiDiPerangkat.getTime() > 10 * 60000 ? `, dikirim ${jam(a.dibuatPada)} (tanpa sinyal)` : ""}
                  </p>
                  <p>
                    Lokasi: {a?.jarakMeter != null ? (
                      <span className={a.dalamRadius === false ? "font-semibold text-red-700" : ""}>
                        sekitar {a.jarakMeter.toLocaleString("id-ID")} m{a.dalamRadius === false ? ", di luar area" : ""}
                      </span>
                    ) : a?.lat != null ? "tercatat" : "–"}
                    {a?.lat != null && (
                      <>
                        {", "}
                        <a className="text-utama-700 underline" target="_blank" rel="noreferrer"
                          href={`https://www.google.com/maps?q=${a.lat},${a.lng}`}>peta</a>
                      </>
                    )}
                  </p>
                  <p>Jurnal: {j ? `${petaJurnal.get(g.id) ?? 0}/${j}` : "–"}</p>
                  <p>
                    Foto: {a?.fotoPath ? (
                      <a className="text-utama-700 underline" href={`/api/foto/${a.id}`} target="_blank" rel="noreferrer">Lihat foto</a>
                    ) : "–"}
                  </p>
                </div>
                {tombolCatat(g.id)}
              </article>
            );
          })}
        </div>
        <div className="hidden md:block">
          <Tabel lengket className="min-w-[680px]">
          <thead>
            <tr><th>Nama</th><th>Status</th><th>Jam absen</th><th>Lokasi</th><th>Jurnal diisi</th><th>Foto</th>{operator && <th><span className="sr-only">Tindakan</span></th>}</tr>
          </thead>
          <tbody>
            {pengguna.map((g) => {
              const a = petaAbsen.get(g.id);
              const j = petaJadwal.get(g.id) ?? 0;
              return (
                <tr key={g.id}>
                  <td><NamaAvatar nama={g.nama} href={`/pegawai/${g.id}`} /></td>
                  <td>
                    {a ? (
                      <Lencana nada={a.status === "HADIR" ? "hijau" : a.status === "IZIN" ? "kuning" : "biru"}>
                        {LABEL_STATUS_GURU[a.status]}
                      </Lencana>
                    ) : <span className="whitespace-nowrap"><Lencana nada={libur ? "netral" : "merah"}>{belumAbsen}</Lencana></span>}
                    {a?.keterangan && <span className="block text-xs text-slate-500">{a.keterangan}</span>}
                  </td>
                  <td className="whitespace-nowrap">{a ? jam(a.waktuMasuk) : "–"}{a && dicatatOperator(a.idKlien) && <span className="block text-xs text-slate-500">dicatat operator</span>}{a?.diisiDiPerangkat && a.dibuatPada.getTime() - a.diisiDiPerangkat.getTime() > 10 * 60000 ? <span className="block text-xs text-slate-500">dikirim {jam(a.dibuatPada)} (tanpa sinyal)</span> : null}</td>
                  <td className="whitespace-nowrap text-xs">
                    {a?.jarakMeter != null ? (
                      <span className={a.dalamRadius === false ? "font-semibold text-red-700" : ""}>
                        sekitar {a.jarakMeter.toLocaleString("id-ID")} m{a.dalamRadius === false ? ", di luar area" : ""}
                      </span>
                    ) : a?.lat != null ? "tercatat" : "–"}
                    {a?.lat != null && (
                      <a className="ml-2 text-utama-700 underline" target="_blank" rel="noreferrer"
                        href={`https://www.google.com/maps?q=${a.lat},${a.lng}`}>peta</a>
                    )}
                  </td>
                  <td>{j ? `${petaJurnal.get(g.id) ?? 0} dari ${j}` : "–"}</td>
                  <td>
                    {a?.fotoPath ? (
                      <a href={`/api/foto/${a.id}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/foto/${a.id}`} alt={`Foto ${g.nama}`} className="h-12 w-12 rounded object-cover" loading="lazy" />
                      </a>
                    ) : "–"}
                  </td>
                  {operator && <td className="text-right">{tombolCatat(g.id)}</td>}
                </tr>
              );
            })}
            {!pengguna.length && <tr><td colSpan={operator ? 7 : 6}><KosongTenang>Tidak ada pegawai pada saringan ini.</KosongTenang></td></tr>}
          </tbody>
          </Tabel>
        </div>
      </Panel>
    </div>
  );
}
