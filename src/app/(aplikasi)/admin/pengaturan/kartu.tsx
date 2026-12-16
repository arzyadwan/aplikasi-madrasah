"use client";

import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";
import type { HasilAksi } from "@/components/form-aksi";
import { Tombol } from "@/components/ui";

export type AksiSimpan = (sebelum: HasilAksi, form: FormData) => Promise<HasilAksi>;

export const kelasKartu = "flex min-w-0 scroll-mt-6 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white";
export const kelasBadan = "flex flex-1 flex-col gap-4 px-4 pt-3.5 pb-4 sm:px-5 sm:pt-4 sm:pb-5";

export function KepalaKartu({ judul, keterangan, aksi }: { judul: string; keterangan: string; aksi?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-slate-900">{judul}</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">{keterangan}</p>
      </div>
      {aksi}
    </div>
  );
}

const WARNA = { biasa: "text-slate-500", ubah: "font-medium text-amber-800", beres: "font-medium text-utama-700", gagal: "font-medium text-red-700" };

/** Kaki kartu: status di kiri, Batal dan Simpan di kanan. `diam` = tidak ada yang perlu disimpan; di HP kakinya disembunyikan. */
export function KakiKartu({ pesan, nada = "biasa", diam, batal, menunggu, tombol = "Simpan" }: {
  pesan?: string; nada?: keyof typeof WARNA; diam?: boolean; batal?: () => void; menunggu: boolean; tombol?: string | null;
}) {
  return (
    <div className={`${diam && nada === "biasa" ? "hidden sm:flex" : "flex"} flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:flex-nowrap sm:px-5`}>
      <p role="status" className={`w-full text-[12.5px] empty:hidden sm:mr-auto sm:w-auto sm:empty:block ${WARNA[nada]}`}>{pesan}</p>
      {batal && <Tombol type="button" varian="garis" className="min-h-11 flex-1 sm:min-h-9 sm:flex-none" onClick={batal} disabled={menunggu}>Batal</Tombol>}
      {tombol && <Tombol varian={diam ? "garis" : "utama"} className={`min-h-11 flex-1 sm:min-h-9 sm:flex-none ${diam ? "max-sm:hidden" : ""}`} disabled={diam || menunggu}>{menunggu ? "Menyimpan…" : tombol}</Tombol>}
    </div>
  );
}

const isi = (form: HTMLFormElement) => JSON.stringify([...new FormData(form)]);

/** Jadikan isian sekarang sebagai nilai awal, supaya Batal kembali ke yang terakhir disimpan. */
function kunciNilai(form: HTMLFormElement) {
  for (const e of form.elements) {
    if (e instanceof HTMLTextAreaElement) e.defaultValue = e.value;
    if (e instanceof HTMLInputElement) {
      if (e.type === "radio" || e.type === "checkbox") e.defaultChecked = e.checked;
      else e.defaultValue = e.value;
    }
  }
}

/** Kartu formulir dengan tombol simpan sendiri. Simpan baru aktif setelah ada isian yang berubah. */
export function KartuSimpan({ aksi, judul, keterangan, className = "", children }: {
  aksi: AksiSimpan; judul: string; keterangan: string; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const awal = useRef<string | null>(null);
  const [berubah, setBerubah] = useState(false);
  const [usang, setUsang] = useState<HasilAksi | null>(null); // hasil yang pesannya tidak berlaku lagi
  const [hasil, kirim, menunggu] = useActionState<HasilAksi, FormData>(async (sebelum, data) => {
    const h = await aksi(sebelum, data);
    const form = ref.current;
    if (h.ok && form) {
      awal.current = JSON.stringify([...data]);
      const sama = isi(form) === awal.current;
      if (sama) kunciNilai(form);
      setBerubah(!sama);
    }
    return h;
  }, {});
  const tampil = hasil !== usang && hasil.pesan ? hasil : null;
  const ingatAwal = (form: HTMLFormElement) => { awal.current ??= isi(form); };

  return (
    <form ref={ref} className={`${kelasKartu} ${className}`}
      onFocus={(e) => ingatAwal(e.currentTarget)}
      onPointerDown={(e) => ingatAwal(e.currentTarget)}
      onInput={(e) => { setUsang(hasil); setBerubah(isi(e.currentTarget) !== awal.current); }}
      onReset={() => { setUsang(hasil); setBerubah(false); }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => kirim(data));
      }}>
      <KepalaKartu judul={judul} keterangan={keterangan} />
      <div className={kelasBadan}>{children}</div>
      <KakiKartu menunggu={menunggu} diam={!berubah} batal={berubah ? () => ref.current?.reset() : undefined}
        nada={tampil ? (tampil.ok ? "beres" : "gagal") : berubah ? "ubah" : "biasa"}
        pesan={tampil?.pesan ?? (berubah ? "Perubahan belum disimpan" : "Tidak ada perubahan")} />
    </form>
  );
}

/** Baris isian angka: nama dan penjelasan di kiri, kotak angka dan satuan di kanan. */
export function BarisAngka({ id, label, keterangan, satuan, ...input }: { id: string; label: string; keterangan: string; satuan: string } & React.ComponentProps<"input">) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0">
        <span className="block text-[13px] font-medium text-slate-700">{label}</span>
        <span className="block text-[12.5px] text-slate-500">{keterangan}</span>
      </label>
      <span className="flex shrink-0 items-center gap-2 text-[13px] text-slate-500">
        <input id={id} name={id} type="number" required className="masukan w-24 text-right" {...input} />{satuan}
      </span>
    </div>
  );
}
