"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";

import { Tombol, type VarianTombol } from "./ui/tombol";

export type HasilAksi = { ok?: boolean; pesan?: string };
type Aksi = (sebelum: HasilAksi, form: FormData) => Promise<HasilAksi>;

/** Formulir dengan server action: menampilkan pesan berhasil/gagal dan bisa dikosongkan setelah berhasil. */
export function FormAksi({
  aksi, children, isi, bilah, tombol = "Simpan", className = "", kosongkan = false, konfirmasi, gayaTombol, varianTombol, kecil,
}: {
  aksi: Aksi; children?: React.ReactNode; tombol?: string;
  /** Isi panjang (mis. tabel bercentang) di atas; isian, pesan, dan tombolnya dikumpulkan dalam satu bilah bergaya `bilah`. */
  isi?: React.ReactNode; bilah?: string; className?: string; kosongkan?: boolean;
  konfirmasi?: string; gayaTombol?: string; varianTombol?: VarianTombol; kecil?: boolean;
}) {
  const [hasil, act, menunggu] = useActionState<HasilAksi, FormData>(aksi, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (hasil.ok && kosongkan) ref.current?.reset(); }, [hasil, kosongkan]);
  const kendali = (
    <>
      {children}
      {hasil.pesan && (
        <p role="status" className={`col-span-full rounded-lg px-3 py-2 text-sm ${hasil.ok ? "bg-utama-50 text-utama-900" : "bg-red-50 text-red-700"}`}>
          {hasil.pesan}
        </p>
      )}
      <Tombol varian={varianTombol} kecil={kecil} className={gayaTombol} disabled={menunggu}>{menunggu ? "Memproses…" : tombol}</Tombol>
    </>
  );
  return (
    <form ref={ref} action={act} className={className}
      onSubmit={(e) => {
        // Dikirim sendiri: lewat `action`, React mengosongkan isian walau server menolaknya
        e.preventDefault();
        if (konfirmasi && !confirm(konfirmasi)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => act(data));
      }}>
      {isi ? <>{isi}<div className={bilah}>{kendali}</div></> : kendali}
    </form>
  );
}
