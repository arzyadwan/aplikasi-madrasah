import Link from "next/link";
import { FormAksi } from "@/components/form-aksi";
import { Ikon } from "@/components/ikon";
import { TombolSalin } from "@/components/tombol-salin";
import { kelasTombol, PanelGeser } from "@/components/ui";
import { nomorWa, pesanPengganti, teksJam, type Calon } from "@/lib/calon-pengganti";
import { tanpaGelar } from "@/lib/data-beranda";
import type { PelajaranTanpaGuru } from "@/lib/data-pengganti";
import { batalkanPengganti, tunjukPengganti } from "./aksi";

const ALASAN = { IZIN: "izin", SAKIT: "sakit", DINAS: "dinas luar", CUTI: "cuti" } as const;

function Pilihan({ judul, daftar }: { judul: string; daftar: Calon[] }) {
  if (!daftar.length) return null;
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-semibold text-slate-900">{judul}</legend>
      <div className="space-y-2">
        {daftar.map((c) => (
          <label key={c.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3 py-2.5 has-checked:border-utama-600 has-checked:bg-utama-50">
            <input type="radio" name="guruId" value={c.id} required className="mt-0.5 size-4 accent-utama-700" />
            <span className="min-w-0">
              <span className="block text-[13.5px] font-semibold text-slate-900">{tanpaGelar(c.nama)}</span>
              <span className="block font-normal text-slate-700">{c.mapel ? `Akan mengajar ${c.mapel}` : "Mapelnya dipilih saat mengisi jurnal"}</span>
              {c.kali > 0 && <span className="block font-normal text-slate-500">Sudah {c.kali} kali menggantikan bulan ini</span>}
              {c.belumDatang && <span className="block text-amber-800">Belum absen datang</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Operator memilih guru untuk satu pelajaran yang ditinggal gurunya, lalu mengabarinya lewat WhatsApp. */
export function PanelPengganti({ p, ditunjuk }: { p: PelajaranTanpaGuru; ditunjuk?: { id: string; nama: string; noHp: string | null } }) {
  const guru = tanpaGelar(p.guru), jam = teksJam(p.jamMulai, p.jamSelesai);
  const pilihan = ditunjuk && p.bisa.find((c) => c.id === ditunjuk.id);
  const keterangan = `${jam.replace("j", "J")}, ${p.waktu}. ${guru} ${ALASAN[p.alasan as keyof typeof ALASAN]}.`;

  if (ditunjuk) {
    const nama = tanpaGelar(ditunjuk.nama), nomor = nomorWa(ditunjuk.noHp);
    const pesan = pesanPengganti({ ...p, nama, guru, mapel: pilihan?.mapel ?? null });
    return (
      <PanelGeser key={`${p.id}-${ditunjuk.id}`} terbuka tutupKe="/beranda" judul={`${nama} mengajar ${p.kelas}`} keterangan={keterangan}>
        <div className="space-y-5 text-[13px]">
          <p className="flex items-center gap-2 font-semibold text-utama-700"><Ikon nama="centang" className="size-4" />Sudah ditunjuk sebagai pengganti</p>
          <div className="space-y-2.5">
            <h3 className="font-semibold text-slate-900">Kabari {nama}</h3>
            <p className="rounded-lg bg-slate-100 px-3.5 py-3 leading-relaxed text-slate-700 select-all">{pesan}</p>
            <div className="flex flex-wrap gap-2">
              {nomor && <a href={`https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`} target="_blank" rel="noreferrer" className={kelasTombol("utama")}>Kirim lewat WhatsApp</a>}
              <TombolSalin teks={pesan} label="Salin pesan" utama={!nomor} />
            </div>
            {!nomor && <p className="text-slate-600">{ditunjuk.noHp ? "Nomor HP-nya belum lengkap." : "Nomor HP belum diisi."} <Link href={`/admin/pengguna?edit=${ditunjuk.id}`} className="font-semibold text-utama-700 underline underline-offset-2">Isi nomornya</Link> supaya pesan bisa langsung dikirim lewat WhatsApp.</p>}
          </div>
          {!pilihan && <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-amber-800">{nama} sekarang punya pelajaran lain di jam ini. Sebaiknya pilih guru lain.</p>}
          <FormAksi aksi={batalkanPengganti} tombol="Pilih guru lain" varianTombol="garis" className="border-t border-slate-200 pt-5">
            <input type="hidden" name="jadwalId" value={p.id} />
          </FormAksi>
        </div>
      </PanelGeser>
    );
  }

  return (
    <PanelGeser key={p.id} terbuka tutupKe="/beranda" judul={`Siapa yang mengajar ${p.kelas}?`} keterangan={keterangan}>
      <div className="space-y-6 text-[13px]">
        {p.bisa.length ? (
          <FormAksi aksi={tunjukPengganti} tombol="Tunjuk sebagai pengganti" gayaTombol="w-full" bilah="sticky -bottom-5 -mx-5 mt-5 space-y-3 border-t border-slate-200 bg-white px-5 py-3"
            isi={<div className="space-y-5">
              <Pilihan judul={`Biasa mengajar di ${p.kelas}`} daftar={p.bisa.filter((c) => c.biasa)} />
              <Pilihan judul={p.bisa.some((c) => c.biasa) ? "Guru lain yang kosong" : "Guru yang kosong"} daftar={p.bisa.filter((c) => !c.biasa)} />
            </div>}>
            <input type="hidden" name="jadwalId" value={p.id} />
          </FormAksi>
        ) : <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-amber-800">Tidak ada guru yang kosong selama {jam}.</p>}
        {p.sebagian.length > 0 && (
          <div>
            <h3 className="mb-1.5 font-semibold text-slate-900">Hanya kosong sebagian</h3>
            <ul className="space-y-1 text-slate-600">
              {p.sebagian.map((g) => <li key={g.id}><span className="font-medium text-slate-900">{tanpaGelar(g.nama)}</span> kosong jam {g.jamKosong.join(" dan ")} saja</li>)}
            </ul>
          </div>
        )}
      </div>
    </PanelGeser>
  );
}
