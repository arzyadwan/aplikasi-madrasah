"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Ikon, type NamaIkon } from "../ikon";
import { type VarianTombol, kelasTombol } from "./tombol";

type Props = {
  /** Label tombol pemicu; kosongkan bila panel hanya dibuka lewat `terbuka` (mode ubah). */
  tombol?: ReactNode;
  ikon?: NamaIkon;
  varian?: VarianTombol;
  judul: ReactNode;
  keterangan?: ReactNode;
  /** Buka saat halaman dimuat, mis. ketika alamat berisi ?edit=… */
  terbuka?: boolean;
  /** Alamat tujuan saat panel ditutup (untuk membuang ?edit=… dari alamat). */
  tutupKe?: string;
  label?: ReactNode;
  kaki?: ReactNode;
  children: ReactNode;
};

/** Panel form yang bergeser dari kanan, memakai <dialog> agar fokus dan tombol Esc tertangani browser. */
export function PanelGeser({ tombol, ikon = "tambah", varian = "utama", judul, label, keterangan, terbuka, tutupKe, kaki, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idJudul = useId();
  const router = useRouter();

  useEffect(() => {
    if (terbuka && !ref.current?.open) ref.current?.showModal();
  }, [terbuka]);

  function tutup() {
    ref.current?.close();
  }

  return (
    <>
      {tombol && (
        <button type="button" className={kelasTombol(varian)} onClick={() => ref.current?.showModal()}>
          <Ikon nama={ikon} className="size-4" />{tombol}
        </button>
      )}
      <dialog ref={ref} aria-labelledby={idJudul} onClose={() => { if (tutupKe) router.replace(tutupKe, { scroll: false }); }}
        onClick={(e) => { if (e.target === e.currentTarget) tutup(); }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[460px] border-l border-slate-200 bg-white p-0 text-slate-800 backdrop:bg-slate-900/30">
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              {label && <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>}
              <h2 id={idJudul} className="mt-0.5 font-display text-[17px] font-bold text-slate-900">{judul}</h2>
              {keterangan && <p className="mt-0.5 text-[12.5px] text-slate-500">{keterangan}</p>}
            </div>
            <button type="button" onClick={tutup} aria-label="Tutup panel" className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <Ikon nama="tutup" className="size-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 [&_label]:text-[12.5px] [&_label]:font-medium [&_label]:text-slate-700 [&_label_.masukan]:mt-1.5">{children}</div>
          {kaki && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">{kaki}</div>}
        </div>
      </dialog>
    </>
  );
}
