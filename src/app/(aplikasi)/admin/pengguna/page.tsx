import {
  KepalaHalaman, DeretKartuAngka, KartuAngka, DeretChip, ChipFilter, PanelDaftar, KotakCari, PanelGeser, Tabel, Lencana, KosongTenang, NamaAvatar, TautanTombol,
} from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormAksi } from "@/components/form-aksi";
import { resetSandi, simpanPengguna, ubahAktif } from "./aksi";

export const metadata: Metadata = { title: "Guru & Pengguna" };

const LABEL = { GURU: "Guru", KEPALA: "Kepala madrasah", ADMIN: "Operator / TU" } as const;
const NADA_PERAN = { GURU: "netral", KEPALA: "hijau", ADMIN: "kuning" } as const;

export default async function HalamanPengguna({ searchParams }: PageProps<"/admin/pengguna">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const daftar = await db.pengguna.findMany({
    orderBy: [{ aktif: "desc" }, { nama: "asc" }],
    include: { kelasWali: { select: { nama: true } }, _count: { select: { jadwal: true } } },
  });
  const edit = typeof sp.edit === "string" ? daftar.find((d) => d.id === sp.edit) : undefined;

  const cocok = (d: (typeof daftar)[number]) => !q || [d.nama, d.username, d.nip ?? "", d.noHp ?? "", ...d.kelasWali.map((k) => k.nama)].some((x) => x.toLowerCase().includes(q));
  const semua = daftar.filter(cocok);
  const guru = daftar.filter((d) => d.peran === "GURU");
  const aktif = daftar.filter((d) => d.aktif).length;
  const wali = daftar.filter((d) => d.kelasWali.length > 0);
  const kelompok = [
    { id: "", label: "Semua", baris: semua },
    { id: "guru", label: "Guru", baris: semua.filter((d) => d.peran === "GURU") },
    { id: "wali", label: "Wali kelas", baris: semua.filter((d) => d.kelasWali.length > 0) },
    { id: "pimpinan-tu", label: "Pimpinan & TU", baris: semua.filter((d) => d.peran !== "GURU") },
    { id: "nonaktif", label: "Nonaktif", baris: semua.filter((d) => !d.aktif) },
  ];
  const pilihan = kelompok.find((g) => g.id === sp.filter) ?? kelompok[0];
  const alamat = (tambahan: Record<string, string>) => `/admin/pengguna?${new URLSearchParams({ ...(pilihan.id && { filter: pilihan.id }), ...(q && { q }), ...tambahan })}`;

  const formPengguna = (p: typeof edit) => (
    <FormAksi key={p?.id ?? "baru"} aksi={simpanPengguna} kosongkan={!p} tombol={p ? "Simpan perubahan" : "Tambah pengguna"} gayaTombol="justify-self-start" className="grid gap-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <label>Nama lengkap *<input name="nama" className="masukan" defaultValue={p?.nama} required /></label>
      <label>Nama pengguna (untuk login) *<input name="username" className="masukan font-mono" defaultValue={p?.username} required autoCapitalize="none" placeholder="contoh: siti.aisyah" /></label>
      <label>Peran
        <select name="peran" className="masukan" defaultValue={p?.peran ?? "GURU"}>
          <option value="GURU">Guru</option><option value="KEPALA">Kepala madrasah</option><option value="ADMIN">Operator / TU</option>
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>NIP / NUPTK<input name="nip" className="masukan" defaultValue={p?.nip ?? ""} /></label>
        <label>No. HP<input name="noHp" className="masukan" defaultValue={p?.noHp ?? ""} inputMode="tel" /></label>
      </div>
      {!p && <label>Kata sandi awal<input name="sandi" className="masukan" placeholder="Kosongkan agar dibuat otomatis" /></label>}
    </FormAksi>
  );

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: "Guru & pengguna" }]} judul="Guru & pengguna"
        keterangan="Kelola akun login guru, kepala madrasah, dan operator/TU."
        aksi={<PanelGeser tombol="Tambah pengguna" judul="Tambah pengguna" keterangan="Kata sandi awal ditampilkan sekali setelah disimpan.">{formPengguna(undefined)}</PanelGeser>} />
      {edit && <PanelGeser terbuka tutupKe={alamat({})} judul={`Ubah ${edit.nama}`}>{formPengguna(edit)}</PanelGeser>}

      <DeretKartuAngka>
        <KartuAngka label="Total akun" nilai={daftar.length} ikon="pengguna" keterangan={`${aktif} aktif · ${daftar.length - aktif} nonaktif`} />
        <KartuAngka label="Guru" nilai={guru.length} ikon="jurnal" keterangan={`${wali.length} wali kelas · ${guru.filter((g) => g._count.jadwal > 0).length} punya jadwal`} />
        <KartuAngka label="Kepala madrasah" nilai={daftar.filter((d) => d.peran === "KEPALA").length} ikon="perisai" keterangan="Akses pemeriksaan jurnal" />
        <KartuAngka label="Operator / TU" nilai={daftar.filter((d) => d.peran === "ADMIN").length} ikon="kunci" keterangan="Akses penuh administrasi" />
      </DeretKartuAngka>

      <PanelDaftar
        alat={<>
          <DeretChip label="Filter pengguna">
            {kelompok.map((g) => <ChipFilter key={g.id} href={`/admin/pengguna?${new URLSearchParams({ ...(g.id && { filter: g.id }), ...(q && { q }) })}`} aktif={pilihan.id === g.id} jumlah={g.baris.length}>{g.label}</ChipFilter>)}
          </DeretChip>
          <KotakCari nilai={q} placeholder="Cari nama, login, NIP, HP, wali…" tetap={{ filter: pilihan.id }} />
        </>}
        kaki={<span>Menampilkan {pilihan.baris.length} dari {daftar.length} pengguna</span>}>
        <div className="hidden md:block">
          <Tabel lengket>
            <thead><tr><th>Pengguna</th><th>Login</th><th>Peran</th><th>Tugas &amp; jadwal</th><th>Status</th><th className="text-right">Aksi</th></tr></thead>
            <tbody>
              {!pilihan.baris.length && <tr><td colSpan={6}><KosongTenang>Tidak ada pengguna pada filter ini.</KosongTenang></td></tr>}
              {pilihan.baris.map((d) => (
                <tr key={d.id} className={d.aktif ? "" : "opacity-60"}>
                  <td><NamaAvatar nama={d.nama} keterangan={[d.nip ? `NIP ${d.nip}` : "NIP belum diisi", d.noHp].filter(Boolean).join(" · ")} /></td>
                  <td><span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">{d.username}</span></td>
                  <td><Lencana nada={NADA_PERAN[d.peran]}>{LABEL[d.peran]}</Lencana></td>
                  <td className="text-[12.5px] text-slate-600">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {d.kelasWali.map((k) => <Lencana key={k.nama} kecil nada="hijau">Wali {k.nama}</Lencana>)}
                      {d._count.jadwal > 0 ? `${d._count.jadwal} jadwal` : !d.kelasWali.length && <span className="text-slate-300">—</span>}
                    </span>
                  </td>
                  <td><span className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium ${d.aktif ? "text-emerald-700" : "text-slate-400"}`}><span className={`size-1.5 rounded-full ${d.aktif ? "bg-emerald-600" : "bg-slate-300"}`} />{d.aktif ? "Aktif" : "Nonaktif"}</span></td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: d.id })}>Ubah</TautanTombol>
                      <FormAksi aksi={resetSandi} tombol="Reset sandi" varianTombol="garis" kecil konfirmasi={`Buat kata sandi baru untuk ${d.nama}?`} className="flex flex-col items-end gap-1">
                        <input type="hidden" name="id" value={d.id} />
                      </FormAksi>
                      <FormAksi aksi={ubahAktif} tombol={d.aktif ? "Nonaktifkan" : "Aktifkan"} varianTombol={d.aktif ? "bahaya" : "garis"} kecil
                        konfirmasi={d.aktif ? `Nonaktifkan ${d.nama}? Ia tidak bisa login lagi.` : undefined} className="flex flex-col items-end gap-1">
                        <input type="hidden" name="id" value={d.id} />
                      </FormAksi>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabel>
        </div>
        <div className="divide-y divide-slate-100 md:hidden">
          {!pilihan.baris.length && <KosongTenang>Tidak ada pengguna pada filter ini.</KosongTenang>}
          {pilihan.baris.map((d) => (
            <div key={d.id} className={`min-w-0 space-y-3 px-4 py-4 ${d.aktif ? "" : "opacity-60"}`}>
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <NamaAvatar nama={d.nama} />
                  <p className="mt-1 break-words text-xs text-slate-500">{[d.nip ? `NIP ${d.nip}` : "NIP belum diisi", d.noHp].filter(Boolean).join(" · ")}</p>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${d.aktif ? "text-emerald-700" : "text-slate-400"}`}><span className={`size-1.5 rounded-full ${d.aktif ? "bg-emerald-600" : "bg-slate-300"}`} />{d.aktif ? "Aktif" : "Nonaktif"}</span>
              </div>
              <div className="min-w-0 space-y-1 text-xs text-slate-500">
                <p className="break-words"><span className="font-medium text-slate-700">Login:</span> {d.username} · <Lencana kecil nada={NADA_PERAN[d.peran]}>{LABEL[d.peran]}</Lencana></p>
                <p className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {d.kelasWali.map((k) => <Lencana key={k.nama} kecil nada="hijau">Wali {k.nama}</Lencana>)}
                  {d._count.jadwal > 0 ? `${d._count.jadwal} jadwal` : !d.kelasWali.length && <span className="text-slate-300">—</span>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: d.id })}>Ubah</TautanTombol>
                <FormAksi aksi={resetSandi} tombol="Reset sandi" varianTombol="garis" kecil konfirmasi={`Buat kata sandi baru untuk ${d.nama}?`} className="flex flex-col items-start gap-1">
                  <input type="hidden" name="id" value={d.id} />
                </FormAksi>
                <FormAksi aksi={ubahAktif} tombol={d.aktif ? "Nonaktifkan" : "Aktifkan"} varianTombol={d.aktif ? "bahaya" : "garis"} kecil
                  konfirmasi={d.aktif ? `Nonaktifkan ${d.nama}? Ia tidak bisa login lagi.` : undefined} className="flex flex-col items-start gap-1">
                  <input type="hidden" name="id" value={d.id} />
                </FormAksi>
              </div>
            </div>
          ))}
        </div>
      </PanelDaftar>
    </div>
  );
}
