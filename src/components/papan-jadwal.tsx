"use client";

import { ChipFilter, DeretChip, KosongTenang, Panel, Tabel } from "@/components/ui";
import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";
import type { Blok, IstirahatPapan, Sel, SelPapan } from "@/lib/data-beranda";
import { istirahatDiTengah, lamaJam } from "@/lib/jam-pelajaran";
import { penggalKata } from "@/lib/penggal-kata";

const titik = (jam: string) => jam.replace(":", ".");

const GAYA_SEL: Record<Sel["status"], { kotak: string; status: string; titik: string }> = {
  terisi: { kotak: "border-slate-200 bg-white", status: "text-slate-500", titik: "bg-utama-600" },
  pengganti: { kotak: "border-amber-300/60 border-l-[3px] border-l-amber-500 bg-amber-50", status: "text-amber-800", titik: "bg-amber-500" },
  berlangsung: { kotak: "border-utama-600 border-[1.5px] bg-white", status: "font-medium text-utama-700", titik: "bg-utama-600" },
  "belum-absen": { kotak: "border-amber-300/60 border-l-[3px] border-l-amber-500 bg-amber-50", status: "text-amber-800", titik: "bg-amber-500" },
  "tanpa-guru": { kotak: "border-red-300 border-[1.5px] border-l-[3px] border-l-red-500 bg-red-50/60", status: "font-medium text-red-700", titik: "bg-red-600" },
  ditunjuk: { kotak: "border-amber-300/60 border-l-[3px] border-l-amber-500 bg-amber-50", status: "text-amber-800", titik: "bg-amber-500" },
  terlambat: { kotak: "border-slate-300 border-dashed bg-white", status: "font-medium text-red-700", titik: "bg-red-600" },
  nanti: { kotak: "border-slate-300 border-dashed bg-transparent", status: "", titik: "" },
};

/** Kata panjang tetap utuh selama muat sebaris, dan baru dipenggal per suku kata bila kotaknya lebih sempit dari katanya. */
const Teks = ({ isi }: { isi: string }) => isi.split(/(\S*\p{L}{8,}\S*)/u).map((k, i) => i % 2 ? <span key={i} className="inline-block max-w-full">{penggalKata(k)}</span> : k);

function SelJadwal({ sel, jp, kelas, bolehTunjuk, kosong = "–" }: { sel: Sel | null; jp: number; kelas: string; bolehTunjuk: boolean; kosong?: string }) {
  if (!sel) return <div className="flex min-h-16 items-center justify-center rounded-[10px] text-xs text-slate-400">{kosong}</div>;
  const g = GAYA_SEL[sel.status];
  const teks = sel.keterangan ?? (sel.tidakHadir ? `${sel.tidakHadir} tidak hadir` : "Hadir semua");
  const redup = sel.status === "nanti";
  // Pelajaran 1 jam hanya selebar satu kolom: teksnya turun baris, tidak dipotong
  const sempit = jp === 1;
  const bentuk = `flex min-h-16 flex-col gap-0.5 rounded-[10px] border py-2 ${sempit ? "px-2 @max-6xl:px-1.5" : "px-2.5"} ${g.kotak}`;
  const isi = (
    <>
      <p className={`flex items-start justify-between gap-1.5 text-[13px] font-semibold ${redup ? "text-slate-500" : "text-slate-900"}`}>
        <span className="min-w-0 leading-snug break-words"><Teks isi={sel.mapel} /></span>{jp > 1 && <span className="shrink-0 text-xs font-normal text-slate-400 tabular-nums">{jp} jam</span>}
      </p>
      <p className={`text-xs ${sempit ? "break-words" : "truncate"} ${redup ? "text-slate-500" : "text-slate-600"}`}>{sempit ? <Teks isi={sel.guru} /> : sel.guru}</p>
      {sel.status === "pengganti" && sel.tidakHadir > 0 && <p className="text-xs text-slate-600">{sel.tidakHadir} siswa tidak hadir</p>}
      {!redup && (sempit ? (
        <p className={`mt-auto text-xs break-words tabular-nums ${g.status}`}><span className={`mr-1.5 inline-block size-[7px] rounded-full align-[1px] ${g.titik}`} /><Teks isi={teks} /></p>
      ) : (
        <p className={`mt-auto flex items-start gap-1.5 text-xs tabular-nums ${g.status}`}>
          <span className={`mt-[5px] h-[7px] w-[7px] shrink-0 rounded-full ${g.titik}`} /><span className="line-clamp-2 min-w-0" title={teks}>{teks}</span>
        </p>
      ))}
    </>
  );
  if (!sel.ganti || !bolehTunjuk) return <div className={bentuk}>{isi}</div>;
  return (
    <Link href={`/beranda?ganti=${sel.ganti}`} scroll={false} className={`${bentuk} transition-shadow hover:ring-2 hover:ring-slate-300`}
      aria-label={`${kelas}, ${sel.mapel}, ${sel.guru}. ${teks}. ${sel.status === "ditunjuk" ? "Lihat pengganti" : "Pilih pengganti"}`}>{isi}</Link>
  );
}

const options = [
  { label: "Semua", warna: "", cocok: () => true },
  { label: "Perlu dicek", warna: "bg-red-600", cocok: (s: Sel) => ["belum-absen", "tanpa-guru", "terlambat"].includes(s.status) },
  { label: "Pengganti", warna: "bg-amber-500", cocok: (s: Sel) => s.status === "pengganti" || s.status === "ditunjuk" },
  { label: "Siswa absen", warna: "bg-emerald-600", cocok: (s: Sel) => s.tidakHadir > 0 },
];

type Baris = { id: string; nama: string; siswa: number; sel: SelPapan[] };

export function PapanJadwal({ blok, istirahat, papan, pilihan, bolehTunjuk = false }: { blok: Blok[]; istirahat: IstirahatPapan[]; papan: Baris[]; pilihan?: ReactNode; bolehTunjuk?: boolean }) {
  const [filter, setFilter] = useState(options[0].label);
  const { cocok } = options.find((opsi) => opsi.label === filter)!;
  const seluruhSel = papan.flatMap((k) => k.sel.flatMap((s) => s.isi ? [s.isi] : []));
  const baris = filter === "Semua" ? papan : papan.filter((k) => k.sel.some((s) => s.isi && cocok(s.isi)));
  const jedaSetelah = (jam: number) => istirahat.find((r) => r.setelah === jam);
  // Saat istirahat yang dibuka jam berikutnya, bukan kembali ke jam pertama
  const [jamTerpilih, setJamTerpilih] = useState(() => {
    const jeda = istirahat.find((r) => r.kini);
    return (blok.find((k) => k.kini) ?? blok.find((k) => jeda && k.jamMulai > jeda.setelah) ?? blok[0])?.jamMulai ?? null;
  });
  const blokTerpilih = blok.find((k) => k.jamMulai === jamTerpilih) ?? blok[0];
  const barisJam = blokTerpilih
    ? baris.map((k) => ({ ...k, selTerpilih: k.sel.find((s) => s.jamMulai <= blokTerpilih.jamMulai && blokTerpilih.jamMulai <= s.jamSelesai) }))
    : [];
  return (
    <Panel judul={pilihan ?? "Papan jadwal"} tanpaPadding
      aksi={<DeretChip label="Filter jadwal">
        {options.map((option) => (
          <ChipFilter key={option.label} aktif={filter === option.label}
            onClick={() => setFilter(option.label)}>
            {option.warna && <span className={`size-1.5 rounded-full ${option.warna}`} />}
            {option.label}
            <span className="opacity-80">{seluruhSel.filter(option.cocok).length}</span>
          </ChipFilter>
        ))}
      </DeretChip>}>
      {blok.length === 0 ? (
        <KosongTenang>Tidak ada jadwal pelajaran pada tanggal ini.</KosongTenang>
      ) : baris.length === 0 ? (
        <KosongTenang>Tidak ada jadwal yang cocok dengan filter ini.</KosongTenang>
      ) : (
        // Di ruang sempit (laptop kecil) kolom dan jaraknya dihemat, supaya 9 jam dan 2 istirahat terlihat tanpa digeser
        <div className="@container hidden md:block"><Tabel style={{ minWidth: 80 + 84 * blok.length + 60 * istirahat.length }} className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 w-[96px] @max-6xl:w-[80px] border-y border-slate-200/80 bg-slate-50 py-2 pr-2.5 pl-4 text-left text-xs font-medium text-slate-600">Kelas</th>
                {blok.map((k) => { const jeda = jedaSetelah(k.jamMulai); return <Fragment key={k.jamMulai}>
                  <th className={`border-y border-l border-slate-200/80 px-2.5! @max-6xl:pr-0! @max-6xl:pl-1! py-2 text-left text-xs font-medium tabular-nums ${k.kini ? "bg-utama-50 text-utama-700" : "bg-slate-50/70 text-slate-600"}`}>
                    <span className={`block text-[13px] font-medium ${k.kini ? "text-utama-900" : "text-slate-900"}`}>Jam {k.jamMulai}</span>
                    <span className={`text-xs font-normal ${k.kini ? "" : "text-slate-400"}`}>{k.kini ? "sampai " : `${titik(k.mulai)}–`}{titik(k.selesai)}</span>
                  </th>
                  {jeda && <th title={`Istirahat ${titik(jeda.mulai)}–${titik(jeda.selesai)}`} className={`w-[64px] @max-6xl:w-[60px] border-y border-l border-slate-200/80 px-1! @max-6xl:px-0! py-2 text-center text-xs tabular-nums ${jeda.kini ? "bg-utama-50 font-medium text-utama-700" : "bg-slate-100/80 font-normal text-slate-600"}`}>
                    <span className="block leading-[19px]">Istirahat</span>{jeda.kini ? "sekarang" : `${lamaJam(jeda)} menit`}
                  </th>}
                </Fragment>; })}
              </tr>
            </thead>
            <tbody>
              {baris.map((k, i) => (
                <tr key={k.id}>
                  <th scope="row" className={`sticky left-0 border-r border-slate-100 bg-white text-left font-normal py-3.5 pr-2.5 pl-4 align-top ${i < baris.length - 1 ? "border-b border-slate-200/80" : ""}`}>
                    <p className="text-[15px] font-semibold text-slate-900">{k.nama}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{k.siswa} siswa</p>
                  </th>
                  {k.sel.map((s) => {
                    const span = s.jamSelesai - s.jamMulai + 1;
                    // Pelajaran yang melewati istirahat ikut menempati kolom istirahatnya
                    const lewat = istirahatDiTengah(istirahat, s.jamMulai, s.jamSelesai), jeda = jedaSetelah(s.jamSelesai);
                    const garis = i < baris.length - 1 ? "border-b border-slate-200/80" : "";
                    const kini = lewat.some((r) => r.kini) || blok.some((b) => b.kini && b.jamMulai >= s.jamMulai && b.jamMulai <= s.jamSelesai);
                    return (
                      <Fragment key={s.jamMulai}>
                      <td colSpan={span + lewat.length} className={`p-1.5! @max-6xl:px-1! align-top ${garis} ${kini ? "bg-utama-50/40" : ""}`}>
                        <SelJadwal sel={s.isi && cocok(s.isi) ? s.isi : null} jp={s.isi ? span : 0} kelas={k.nama} bolehTunjuk={bolehTunjuk} />
                      </td>
                      {jeda && <td className={`${garis} ${jeda.kini ? "bg-utama-50" : "bg-slate-100/80"}`} />}
                      </Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
        </Tabel></div>
      )}
      {blok.length > 0 && <div className="md:hidden">
        <div className="border-b border-slate-100 px-4 py-3">
          <DeretChip label="Pilih jam" className="flex-nowrap overflow-x-auto">
            {blok.map((k) => { const jeda = jedaSetelah(k.jamMulai); return <Fragment key={k.jamMulai}>
              <ChipFilter aktif={jamTerpilih === k.jamMulai} onClick={() => setJamTerpilih(k.jamMulai)}>
                <span className="whitespace-nowrap">Jam {k.jamMulai}</span>
                <span className="text-xs font-normal opacity-80">{titik(k.mulai)}</span>
              </ChipFilter>
              {jeda && <span className={`shrink-0 self-center text-xs whitespace-nowrap tabular-nums ${jeda.kini ? "font-semibold text-utama-700" : "text-slate-500"}`}>Istirahat {titik(jeda.mulai)}</span>}
            </Fragment>; })}
          </DeretChip>
        </div>
        {barisJam.length === 0
          ? <KosongTenang>Tidak ada jadwal yang cocok dengan filter ini.</KosongTenang>
          : <div className="divide-y divide-slate-100">
              {barisJam.map((k) => (
                <div key={k.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="break-words text-[13px] font-semibold text-slate-900">{k.nama}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{k.siswa} siswa</p>
                  </div>
                  <SelJadwal sel={k.selTerpilih?.isi && cocok(k.selTerpilih.isi) ? k.selTerpilih.isi : null}
                    jp={k.selTerpilih ? k.selTerpilih.jamSelesai - k.selTerpilih.jamMulai + 1 : 0}
                    kelas={k.nama} bolehTunjuk={bolehTunjuk} kosong="Tidak ada pelajaran" />
                </div>
              ))}
            </div>}
      </div>}
    </Panel>
  );
}
