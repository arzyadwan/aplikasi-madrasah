import Link from "next/link";
import { FormAksi } from "@/components/form-aksi";
import { KosongTenang, Panel, PanelGeser, Tabel, TautanTombol } from "@/components/ui";
import { daftarLibur } from "@/lib/data-libur";
import { db } from "@/lib/db";
import { aturDariPengaturan, mingguEfektif, semesterDari, semesterDariKode } from "@/lib/jam-mengajar";
import { hariMasuk, kiraLibur, liburPada, type Libur } from "@/lib/libur";
import { validBulan } from "@/lib/rekap-pegawai";
import { akhirBulan, formatTanggal, hariSekolah, HARI_SEKOLAH, NAMA_BULAN, NAMA_HARI, nomorHari, rentangTanggal, tanggalLokal } from "@/lib/waktu";
import { hapusLibur, simpanLibur } from "./aksi-libur";
import { IsianLibur } from "./isian-libur";

type Cari = Record<string, string | string[] | undefined>;

const URUTAN_HARI = [...HARI_SEKOLAH, 5];
const geserBulan = (bulan: string, n: number) => {
  const b = Number(bulan.slice(0, 4)) * 12 + Number(bulan.slice(5)) - 1 + n;
  return `${Math.floor(b / 12)}-${String((b % 12) + 1).padStart(2, "0")}`;
};
const rentang = (l: Libur) => (l.dari === l.sampai ? formatTanggal(l.dari) : `${formatTanggal(l.dari, false)} sampai ${formatTanggal(l.sampai, false)}`);

export async function HariLibur({ sp }: { sp: Cari }) {
  const hariIni = tanggalLokal();
  const [libur, pengaturan] = await Promise.all([daftarLibur(), db.pengaturan.findUnique({ where: { id: 1 } })]);
  const bulan = validBulan(sp.bulan) ? sp.bulan : hariIni.slice(0, 7);
  const alamat = (tambahan: Record<string, string> = {}) => `/admin/pengaturan?${new URLSearchParams({ tab: "libur", bulan, ...tambahan })}`;

  const diubah = libur.find((l) => l.id === sp.ubah);
  const tambah = !diubah && sp.ubah === "baru";
  const tanggalAwal = typeof sp.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) ? sp.tanggal : "";
  const depan = libur.filter((l) => l.sampai >= hariIni), lewat = libur.filter((l) => l.sampai < hariIni).reverse();

  const atur = aturDariPengaturan(pengaturan);
  const tahun = semesterDari(hariIni, atur).kode.slice(0, 4);
  const masuk = hariMasuk(libur);
  const semester = [1, 2].map((n) => {
    const s = semesterDariKode(`${tahun}-${n}`, atur)!;
    const sekolah = rentangTanggal(s.dari, s.sampai).filter(hariSekolah), tersisa = sekolah.filter(masuk).length;
    return { ...s, libur: sekolah.length - tersisa, sekolah: tersisa, pekan: mingguEfektif(s.dari, s.sampai, masuk) };
  });

  const baris = (l: Libur) => {
    const n = kiraLibur(l.dari, l.sampai, hariIni).hari, sudah = l.sampai < hariIni;
    return (
      <li key={l.id} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:gap-3.5">
        <span className={`rounded-lg py-1 text-center leading-tight ${sudah ? "bg-slate-100 text-slate-600" : "bg-amber-100 text-amber-900"}`}>
          <b className="block font-display text-[17px] font-bold tabular-nums">{Number(l.dari.slice(8))}</b><span className="block text-[11.5px] font-semibold">{NAMA_BULAN[Number(l.dari.slice(5, 7)) - 1].slice(0, 3)}</span>
        </span>
        <span className="min-w-0"><b className="block text-sm font-semibold break-words text-slate-900">{l.nama}</b>
          <span className="block text-[12.5px] text-slate-500">{rentang(l)}. {n ? `${n} hari sekolah` : "Tidak mengurangi hari sekolah"}</span></span>
        <TautanTombol kecil varian="garis" scroll={false} href={alamat({ ubah: l.id })} aria-label={`Ubah ${l.nama}`}>Ubah</TautanTombol>
      </li>
    );
  };
  const kelompok = (judul: string, daftar: Libur[], kosong: string) => (
    <section>
      <h3 className="border-y border-slate-100 bg-slate-50 px-4 py-2 text-[12.5px] font-semibold text-slate-500">{judul}</h3>
      {daftar.length ? <ul className="divide-y divide-slate-100">{daftar.map(baris)}</ul> : <KosongTenang>{kosong}</KosongTenang>}
    </section>
  );

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-2">
      {(diubah || tambah) && (
        <PanelGeser key={diubah?.id ?? tanggalAwal} terbuka tutupKe={alamat()} judul={diubah ? "Ubah hari libur" : "Tambah hari libur"} keterangan="Berlaku untuk siswa dan semua pegawai.">
          <FormAksi aksi={simpanLibur} tombol="Simpan libur" className="space-y-4">
            {diubah && <input type="hidden" name="id" value={diubah.id} />}
            <IsianLibur awal={diubah ?? { nama: "", dari: tanggalAwal, sampai: tanggalAwal }} lain={libur.filter((l) => l !== diubah)} hariIni={hariIni} />
          </FormAksi>
          {diubah && (
            <FormAksi aksi={hapusLibur} tombol="Hapus libur" varianTombol="bahaya" className="mt-6 space-y-3 border-t border-slate-200 pt-5" konfirmasi={`Hapus ${diubah.nama} dari daftar libur?`}>
              <input type="hidden" name="id" value={diubah.id} />
              <p className="text-[12.5px] text-slate-500">Setelah dihapus, tanggalnya dihitung lagi sebagai hari sekolah.</p>
            </FormAksi>
          )}
        </PanelGeser>
      )}

      <div className="min-w-0 space-y-5">
        <Panel judul="Daftar hari libur" keterangan="Jumat sudah libur setiap pekan, jadi tidak perlu ditambahkan." tanpaPadding
          aksi={<TautanTombol scroll={false} href={alamat({ ubah: "baru" })}>Tambah libur</TautanTombol>}>
          {(sp.selesai === "simpan" || sp.selesai === "hapus") && <p role="status" className="px-4 py-2.5 text-[13px] font-semibold text-utama-700">{sp.selesai === "simpan" ? "Hari libur tersimpan." : "Hari libur dihapus."}</p>}
          {kelompok("Akan datang", depan, "Belum ada libur yang akan datang.")}
          {lewat.length > 0 && kelompok("Sudah lewat", lewat, "")}
        </Panel>
        <Panel judul={`Hari sekolah tahun ajaran ${tahun}/${Number(tahun) + 1}`} keterangan="Dipakai untuk menghitung target jam mengajar." tanpaPadding>
          <Tabel className="max-sm:[&_td]:px-2 max-sm:[&_thead_th]:px-2">
            <thead><tr><th>Semester</th><th className="text-right">Libur</th><th className="text-right">Hari sekolah</th><th className="text-right">Pekan efektif</th></tr></thead>
            <tbody>{semester.map((s) => <tr key={s.kode}>
              <td><b className="block font-semibold text-slate-900">{s.nama.split(" ")[0]}</b><span className="text-xs text-slate-500">{formatTanggal(s.dari, false)} sampai {formatTanggal(s.sampai, false)}</span></td>
              <td className="text-right whitespace-nowrap">{s.libur} hari</td><td className="text-right whitespace-nowrap">{s.sekolah} hari</td><td className="text-right font-semibold text-slate-900">{s.pekan}</td>
            </tr>)}</tbody>
          </Tabel>
        </Panel>
      </div>

      <Panel judul="Kalender" keterangan="Ketuk tanggal untuk menandai atau mengubah libur." aksi={<>
        <TautanTombol kecil varian="garis" scroll={false} href={alamat({ bulan: geserBulan(bulan, -1) })}>Sebelumnya</TautanTombol>
        <TautanTombol kecil varian="garis" scroll={false} href={alamat({ bulan: geserBulan(bulan, 1) })}>Berikutnya</TautanTombol>
      </>}>
        <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
          {[0, 1, 2, 3].map((n) => {
            const b = geserBulan(bulan, n), awal = `${b}-01`;
            return (
              <section key={b} className={n > 1 ? "max-sm:hidden" : ""}>
                <h3 className="mb-2 text-sm font-semibold text-slate-900">{NAMA_BULAN[Number(b.slice(5)) - 1]} {b.slice(0, 4)}</h3>
                <div className="grid grid-cols-7 gap-1 text-center text-[13px] tabular-nums">
                  {URUTAN_HARI.map((h) => <span key={h} className="pb-1 text-xs text-slate-500">{NAMA_HARI[h].slice(0, 3)}</span>)}
                  {Array.from({ length: (nomorHari(awal) + 1) % 7 }, (_, i) => <span key={i} />)}
                  {rentangTanggal(awal, akhirBulan(awal)).map((t) => {
                    const l = liburPada(libur, t), angka = Number(t.slice(8)), kini = t === hariIni ? "ring-2 ring-utama-700 ring-inset font-bold" : "";
                    if (!hariSekolah(t)) return <span key={t} className={`grid h-11 place-items-center text-slate-400 ${kini}`} title="Jumat, libur setiap pekan">{angka}</span>;
                    return <Link key={t} scroll={false} prefetch={false} href={alamat(l ? { ubah: l.id } : { ubah: "baru", tanggal: t })} aria-label={`${formatTanggal(t)}${l ? `, ${l.nama}` : ", tandai libur"}`} title={l?.nama}
                      className={`grid h-11 place-items-center rounded-lg ${kini} ${l ? "bg-amber-100 font-bold text-amber-900 hover:bg-amber-200" : "text-slate-800 hover:bg-slate-100"}`}>{angka}</Link>;
                  })}
                </div>
              </section>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">Kuning berarti libur, abu-abu berarti Jumat, dan garis hijau menandai hari ini.</p>
      </Panel>
    </div>
  );
}
