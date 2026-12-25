"use client";

import { useState, type ReactNode } from "react";
import { BarProgres, ChipFilter, DeretChip, KosongTenang, Lencana, Panel, Tabel, TeksNada } from "@/components/ui";
import { LABEL_STATUS_SISWA, type StatusSiswa } from "@/lib/tipe";
import { type KelasPantauan, nadaStatus, persen, statusSiswa, totalKelas } from "./rekap-kelas";

const filterKelas = [
  { label: "Semua", cocok: () => true },
  { label: "Ada Alpa", cocok: (k: KelasPantauan) => k.rekap.A > 0 },
  { label: "Jurnal belum lengkap", cocok: (k: KelasPantauan) => k.terisi < k.jadwal },
  { label: "Hadir penuh", cocok: (k: KelasPantauan) => k.rekap.H > 0 && k.tidakHadir.length === 0 },
];

function Kehadiran({ rekap }: { rekap: KelasPantauan["rekap"] }) {
  const total = statusSiswa.reduce((n, s) => n + rekap[s], 0);
  if (!total) return <span className="text-slate-400">–</span>;
  const nilai = persen(rekap.H, total);
  return <div className="min-w-20 space-y-1">
    <span className="font-semibold tabular-nums">{Math.round(nilai)}%</span>
    <BarProgres segmen={[{ nilai, nada: nilai === 100 ? "hijau" : "kuning" }]} />
  </div>;
}

function AngkaStatus({ rekap }: { rekap: KelasPantauan["rekap"] }) {
  return statusSiswa.map((s) => <td key={s} className="tabular-nums">
    {rekap[s] ? <TeksNada nada={nadaStatus[s]}>{rekap[s]}</TeksNada> : <span className="text-slate-400">0</span>}
  </td>);
}

function Catatan({ kelas }: { kelas: KelasPantauan }) {
  if (!kelas.tidakHadir.length) return kelas.rekap.H
    ? <TeksNada nada="hijau">Hadir semua</TeksNada>
    : <span className="text-slate-400">Belum ada catatan</span>;
  return <ul className="space-y-1.5">{kelas.tidakHadir.map((s, i) => {
    const jenis = [...new Set(s.status.map((catatan) => catatan[0] as StatusSiswa))];
    return <li key={i}>
      <div className="flex flex-wrap items-center gap-1.5"><strong className="font-medium">{s.nama}</strong>
        {jenis.map((kode) => <Lencana key={kode} nada={nadaStatus[kode]}>{LABEL_STATUS_SISWA[kode]}</Lencana>)}
      </div>
      <span className="text-xs text-slate-500">{s.status.length} pelajaran: {s.status.join(", ")}</span>
    </li>;
  })}</ul>;
}

export function TabelKelas({ kelas, pilihan }: { kelas: KelasPantauan[]; pilihan?: ReactNode }) {
  const [aktif, pilih] = useState("Semua");
  const terlihat = kelas.filter((filterKelas.find((f) => f.label === aktif) ?? filterKelas[0]).cocok);
  const total = totalKelas(terlihat);
  return <Panel judul={pilihan ?? "Kehadiran siswa per kelas"} tanpaPadding
    aksi={<DeretChip label="Filter kelas">{filterKelas.map((f) => <ChipFilter key={f.label} aktif={f.label === aktif}
        jumlah={kelas.filter(f.cocok).length} onClick={() => pilih(f.label)}>{f.label}</ChipFilter>)}</DeretChip>}>
    <div className="divide-y divide-slate-100 md:hidden">
      {terlihat.map((k) => (
        <article key={k.id} className="min-w-0 space-y-3 p-4">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <strong className="block break-words text-sm text-slate-900">{k.nama}</strong>
              <span className="text-xs text-slate-500">{k.jumlahSiswa} siswa</span>
            </div>
            <Lencana nada={k.terisi < k.jadwal ? "kuning" : k.jadwal ? "hijau" : "netral"}>{k.terisi}/{k.jadwal}</Lencana>
          </div>
          <div className="flex min-w-0 items-start justify-between gap-3 text-xs text-slate-500">
            <span>Tingkat kehadiran</span>
            <Kehadiran rekap={k.rekap} />
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
            {statusSiswa.map((s) => (
              <span key={s}>
                {s}: {k.rekap[s] ? <TeksNada nada={nadaStatus[s]}>{k.rekap[s]}</TeksNada> : <span className="text-slate-400">0</span>}
              </span>
            ))}
          </div>
          <div className="min-w-0 text-sm">
            <span className="mb-1 block text-xs text-slate-500">Catatan tidak hadir</span>
            <Catatan kelas={k} />
          </div>
        </article>
      ))}
      {!terlihat.length && <KosongTenang>Tidak ada kelas untuk filter ini.</KosongTenang>}
      <div className="space-y-2 bg-slate-50 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <strong className="block text-sm text-slate-900">Total</strong>
            <span className="text-xs font-normal text-slate-500">{total.siswa} siswa</span>
          </div>
          <Kehadiran rekap={total} />
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>Jurnal: {total.terisi}/{total.jadwal}</span>
          {statusSiswa.map((s) => (
            <span key={s}>
              {s}: {total[s] ? <TeksNada nada={nadaStatus[s]}>{total[s]}</TeksNada> : <span className="text-slate-400">0</span>}
            </span>
          ))}
        </div>
        <span className="block text-xs text-slate-500">{total.tidakHadir} siswa tercatat tidak hadir</span>
      </div>
    </div>
    <div className="hidden md:block">
      <Tabel className="min-w-[760px]">
      <thead><tr><th>Kelas</th><th>Tingkat kehadiran</th><th>Jurnal</th>
        {statusSiswa.map((s) => <th key={s}><abbr title={LABEL_STATUS_SISWA[s]} className="no-underline">{s}</abbr></th>)}
        <th>Catatan tidak hadir</th></tr></thead>
      <tbody>{terlihat.map((k) => <tr key={k.id}>
        <td><strong>{k.nama}</strong><span className="block text-xs text-slate-500">{k.jumlahSiswa} siswa</span></td>
        <td><Kehadiran rekap={k.rekap} /></td><td><Lencana nada={k.terisi < k.jadwal ? "kuning" : k.jadwal ? "hijau" : "netral"}>{k.terisi}/{k.jadwal}</Lencana></td>
        <AngkaStatus rekap={k.rekap} /><td><Catatan kelas={k} /></td>
      </tr>)}
      {!terlihat.length && <tr><td colSpan={8}><KosongTenang>Tidak ada kelas untuk filter ini.</KosongTenang></td></tr>}</tbody>
      <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold"><tr>
        <td>Total<span className="block text-xs font-normal text-slate-500">{total.siswa} siswa</span></td>
        <td><Kehadiran rekap={total} /></td><td>{total.terisi}/{total.jadwal}</td><AngkaStatus rekap={total} />
        <td>{total.tidakHadir} siswa tercatat tidak hadir<span className="block text-xs font-normal text-slate-500">H, S, I, A dihitung per jam pelajaran</span></td>
      </tr></tfoot>
      </Tabel>
    </div>
  </Panel>;
}
