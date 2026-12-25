import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi } from "@/components/form-aksi";
import {
  ChipFilter, DeretChip, KepalaHalaman, KosongTenang, KotakCari, Lencana, NamaAvatar, PanelDaftar, PanelGeser, Tabel, TautanTombol,
} from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { DARI_PERAN, gabungPegawai, type BarisPegawai } from "@/lib/daftar-pegawai";
import { db } from "@/lib/db";
import { jpPertemuan } from "@/lib/jam-mengajar";
import { KELOMPOK, LABEL_KELOMPOK } from "@/lib/rekap-pegawai";
import { imporPegawai } from "../../laporan/pegawai/aksi";
import { pisahkanAkun, resetSandi, simpanOrang, ubahAktif } from "./aksi";
import { IsianAkun } from "./isian-akun";

export const metadata: Metadata = { title: "Pegawai" };

const LABEL = { GURU: "Guru", KEPALA: "Kepala madrasah", ADMIN: "Operator / TU" } as const;
const NADA_PERAN = { GURU: "netral", KEPALA: "hijau", ADMIN: "kuning" } as const;

function PilihKelompok({ nilai = "GURU" }: { nilai?: string }) {
  return <select name="kelompok" className="masukan" defaultValue={nilai}>{KELOMPOK.map((k) => <option key={k} value={k}>{LABEL_KELOMPOK[k]}</option>)}</select>;
}

function FormTempel() {
  return (
    <FormAksi aksi={imporPegawai} className="grid gap-4" gayaTombol="justify-self-start" tombol="Tambahkan pegawai" kosongkan>
      <p className="text-[13px] text-slate-600">Di Excel, blok kolom Nama, Jabatan, dan Tugas tambahan beserta baris judul kelompoknya, salin, lalu tempel di sini. Nama yang sudah ada dilewati.</p>
      <label>Daftar pegawai *<textarea name="teks" className="masukan min-h-56 text-xs" required /></label>
      <label>Kelompok untuk baris sebelum judul kelompok pertama<PilihKelompok /></label>
    </FormAksi>
  );
}

function FormOrang({ orang, akunBebas }: { orang?: BarisPegawai; akunBebas: { id: string; nama: string }[] }) {
  const { pegawai: p, akun: a } = orang ?? {};
  const bawaan = a ? DARI_PERAN[a.peran] : null;
  return (
    <FormAksi aksi={simpanOrang} kosongkan={!orang} className="grid gap-4" gayaTombol="justify-self-start" tombol={orang ? "Simpan perubahan" : "Tambah pegawai"}>
      {orang && <input type="hidden" name="id" value={orang.kunci} />}
      <label>Nama lengkap dan gelar *<input name="nama" className="masukan" defaultValue={orang?.nama} required maxLength={120} /></label>
      <div className="grid grid-cols-2 gap-4">
        <label>Kelompok<PilihKelompok nilai={p?.kelompok ?? bawaan?.kelompok} /></label>
        <label>Urutan di daftar<input name="urutan" type="number" min="0" max="999" className="masukan" defaultValue={p?.urutan} placeholder="Paling akhir" /></label>
      </div>
      <label>Jabatan<input name="jabatan" className="masukan" maxLength={120} defaultValue={(p ? p.jabatan : bawaan?.jabatan) ?? ""} placeholder="Contoh: Bahasa Inggris" /></label>
      <label>Tugas tambahan<input name="tugasTambahan" className="masukan" maxLength={160} defaultValue={p?.tugasTambahan ?? ""} placeholder="Contoh: Wakamad Sarpras" /></label>
      {p && <label className="flex items-center gap-2"><input type="checkbox" name="aktif" defaultChecked={p.aktif} className="size-4 accent-utama-700" /> Masih bekerja (tampil di rekap honor)</label>}
      <h3 className="mt-2 border-t border-slate-200 pt-5 text-sm font-semibold text-slate-900">Akun aplikasi</h3>
      <IsianAkun akun={a ?? undefined} akunBebas={p ? akunBebas : []} awal={orang ? "tanpa" : "baru"} />
    </FormAksi>
  );
}

function AksiAkun({ akun: a, nama }: { akun: NonNullable<BarisPegawai["akun"]>; nama: string }) {
  return (
    <section className="mt-7 space-y-5 border-t border-slate-200 pt-5 text-[12.5px] text-slate-600">
      <FormAksi aksi={resetSandi} tombol="Buat kata sandi baru" varianTombol="garis" konfirmasi={`Buat kata sandi baru untuk ${nama}? Kata sandi lamanya tidak berlaku lagi.`} className="grid justify-items-start gap-2">
        <input type="hidden" name="id" value={a.id} />
        <p>Untuk yang lupa kata sandi. Kata sandi baru ditampilkan sekali di sini.</p>
      </FormAksi>
      <FormAksi aksi={ubahAktif} tombol={a.aktif ? "Nonaktifkan akun" : "Aktifkan akun"} varianTombol={a.aktif ? "bahaya" : "garis"}
        konfirmasi={a.aktif ? `Nonaktifkan akun ${nama}? Ia tidak bisa masuk lagi.` : undefined} className="grid justify-items-start gap-2">
        <input type="hidden" name="id" value={a.id} />
        <p>{a.aktif ? "Untuk yang sudah berhenti atau cuti panjang. Catatan lamanya tetap tersimpan." : "Akun ini sedang nonaktif, jadi belum bisa masuk."}</p>
      </FormAksi>
    </section>
  );
}

function Jabatan({ orang: { pegawai: p } }: { orang: BarisPegawai }) {
  if (!p) return <span className="text-xs text-slate-400">Belum masuk rekap</span>;
  return <span className="block text-[12.5px] text-slate-600">{LABEL_KELOMPOK[p.kelompok as keyof typeof LABEL_KELOMPOK]}
    {(p.jabatan || p.tugasTambahan) && <span className="block text-xs text-slate-500">{[p.jabatan, p.tugasTambahan].filter(Boolean).join(", ")}</span>}
  </span>;
}

function Akun({ orang: { akun: a } }: { orang: BarisPegawai }) {
  if (!a) return <span className="text-xs text-slate-400">Tanpa akun</span>;
  return <span className="flex flex-wrap items-center gap-1.5">
    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">{a.username}</span>
    {a.peran !== "GURU" && <Lencana kecil nada={NADA_PERAN[a.peran]}>{LABEL[a.peran]}</Lencana>}
  </span>;
}

function Tugas({ orang: { akun: a } }: { orang: BarisPegawai }) {
  const jam = (a?.jadwal ?? []).reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0), wali = a?.kelasWali ?? [];
  if (!jam && !wali.length) return <span className="text-slate-400">–</span>;
  return <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-600">
    {wali.map((k) => <Lencana key={k.nama} kecil nada="hijau">Wali {k.nama}</Lencana>)}
    {jam > 0 && `${jam} jam per pekan`}
  </span>;
}

const bekerja = (x: BarisPegawai) => x.pegawai?.aktif !== false && x.akun?.aktif !== false;
/** Hanya yang tidak biasa yang ditandai; orang aktif tidak perlu label. */
function Status({ orang: x }: { orang: BarisPegawai }) {
  if (bekerja(x)) return null;
  return <Lencana kecil nada="kuning">{x.pegawai?.aktif === false ? "Tidak bekerja lagi" : "Akun nonaktif"}</Lencana>;
}

const kontak = ({ akun: a }: BarisPegawai) => a && [a.nip && `NIP ${a.nip}`, a.noHp].filter(Boolean).join(", ");

export default async function HalamanPegawai({ searchParams }: PageProps<"/admin/pengguna">) {
  await wajibLogin(["ADMIN"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const [akun, pegawai] = await Promise.all([
    db.pengguna.findMany({
      select: { id: true, nama: true, username: true, peran: true, nip: true, noHp: true, aktif: true, kelasWali: { select: { nama: true } }, jadwal: { select: { jamMulai: true, jamSelesai: true } } },
    }),
    db.pegawai.findMany(),
  ]);
  const daftar = gabungPegawai(akun, pegawai);
  const edit = typeof sp.edit === "string" ? daftar.find((x) => x.kunci === sp.edit || x.pegawai?.id === sp.edit) : undefined;
  const akunBebas = daftar.flatMap((x) => x.akun && !x.pegawai ? [{ id: x.akun.id, nama: x.akun.nama }] : []);

  const semua = daftar.filter((x) => !q || [x.nama, x.akun?.username, x.akun?.nip, x.akun?.noHp, x.pegawai?.jabatan, x.pegawai?.tugasTambahan, ...(x.akun?.kelasWali ?? []).map((k) => k.nama)]
    .some((v) => v?.toLowerCase().includes(q)));
  const kelompok = [
    { id: "", label: "Semua", baris: semua },
    { id: "guru", label: "Guru", baris: semua.filter((x) => x.akun?.peran === "GURU" || x.pegawai?.kelompok === "GURU") },
    { id: "wali", label: "Wali kelas", baris: semua.filter((x) => x.akun?.kelasWali?.length) },
    { id: "tanpa-akun", label: "Tanpa akun", baris: semua.filter((x) => !x.akun) },
    { id: "belum-rekap", label: "Belum masuk rekap honor", baris: semua.filter((x) => !x.pegawai) },
    { id: "nonaktif", label: "Nonaktif", baris: semua.filter((x) => !bekerja(x)) },
  ];
  const pilihan = kelompok.find((g) => g.id === sp.filter) ?? kelompok[0];
  const alamat = (tambahan: Record<string, string>) => `/admin/pengguna?${new URLSearchParams({ ...(pilihan.id && { filter: pilihan.id }), ...(q && { q }), ...tambahan })}`;

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Data madrasah" }, { label: "Pegawai" }]} judul="Pegawai"
        keterangan="Semua guru dan pegawai madrasah, dengan atau tanpa akun aplikasi."
        aksi={<>
          <PanelGeser tombol="Tempel dari Excel" ikon="unggah" varian="garis" judul="Tempel dari Excel"><FormTempel /></PanelGeser>
          <PanelGeser tombol="Tambah pegawai" judul="Tambah pegawai" keterangan="Kata sandi awal ditampilkan sekali setelah disimpan."><FormOrang akunBebas={akunBebas} /></PanelGeser>
        </>} />

      {edit && (
        <PanelGeser key={`${edit.kunci}-${edit.pegawai?.penggunaId}`} terbuka tutupKe={alamat({})} judul={edit.nama} keterangan="Data pegawai dan akun aplikasi">
          <FormOrang orang={edit} akunBebas={akunBebas} />
          {edit.akun && <AksiAkun akun={edit.akun} nama={edit.nama} />}
          {edit.akun && edit.pegawai && (
            <FormAksi aksi={pisahkanAkun} tombol="Pisahkan akun dari data pegawai" varianTombol="garis" kecil className="mt-7 grid justify-items-start gap-3 border-t border-slate-200 pt-5"
              konfirmasi={`Pisahkan akun ${edit.akun.username} dari data pegawai ${edit.nama}?`}>
              <input type="hidden" name="pegawaiId" value={edit.pegawai.id} />
              <p className="text-[12.5px] text-slate-500">Pakai bila akun ini terhubung ke orang yang salah. Keduanya tetap ada dan bisa dihubungkan lagi.</p>
            </FormAksi>
          )}
        </PanelGeser>
      )}

      <PanelDaftar
        alat={<>
          <DeretChip label="Filter pegawai">
            {kelompok.filter((g) => g.baris.length > 0 || !g.id || g.id === pilihan.id).map((g) => <ChipFilter key={g.id} href={`/admin/pengguna?${new URLSearchParams({ ...(g.id && { filter: g.id }), ...(q && { q }) })}`} aktif={pilihan.id === g.id} jumlah={g.baris.length}>{g.label}</ChipFilter>)}
          </DeretChip>
          <KotakCari nilai={q} placeholder="Cari nama, login, NIP, jabatan…" tetap={{ filter: pilihan.id }} />
        </>}
        kaki={<>
          <span>Menampilkan {pilihan.baris.length} dari {daftar.length} pegawai</span>
          {akunBebas.length > 0 && <Link href="/laporan/pegawai" className="font-semibold text-utama-700 hover:underline">Masukkan {akunBebas.length} orang ke rekap honor</Link>}
        </>}>
        <div className="hidden md:block">
          <Tabel lengket>
            <thead><tr><th>Pegawai</th><th>Kelompok &amp; jabatan</th><th>Akun</th><th>Mengajar</th><th><span className="sr-only">Tindakan</span></th></tr></thead>
            <tbody>
              {!pilihan.baris.length && <tr><td colSpan={5}><KosongTenang>Tidak ada pegawai pada filter ini.</KosongTenang></td></tr>}
              {pilihan.baris.map((x) => (
                <tr key={x.kunci}>
                  <td><span className="flex flex-wrap items-center gap-2"><NamaAvatar nama={x.nama} keterangan={kontak(x)} href={`/pegawai/${x.kunci}`} /><Status orang={x} /></span></td>
                  <td><Jabatan orang={x} /></td>
                  <td><Akun orang={x} /></td>
                  <td><Tugas orang={x} /></td>
                  <td className="text-right"><TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: x.kunci })} aria-label={`Ubah ${x.nama}`}>Ubah</TautanTombol></td>
                </tr>
              ))}
            </tbody>
          </Tabel>
        </div>
        <div className="divide-y divide-slate-100 md:hidden">
          {!pilihan.baris.length && <KosongTenang>Tidak ada pegawai pada filter ini.</KosongTenang>}
          {pilihan.baris.map((x) => (
            <div key={x.kunci} className="min-w-0 space-y-3 px-4 py-4">
              <div className="flex min-w-0 items-start justify-between gap-3"><NamaAvatar nama={x.nama} keterangan={kontak(x)} href={`/pegawai/${x.kunci}`} /><Status orang={x} /></div>
              <Jabatan orang={x} />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><Akun orang={x} /><Tugas orang={x} /></div>
              <TautanTombol kecil varian="garis" scroll={false} href={alamat({ edit: x.kunci })} aria-label={`Ubah ${x.nama}`}>Ubah</TautanTombol>
            </div>
          ))}
        </div>
      </PanelDaftar>
    </div>
  );
}
