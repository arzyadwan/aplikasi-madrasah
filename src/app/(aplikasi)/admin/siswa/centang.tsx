"use client";

import { useEffect, useRef, useState } from "react";

const kotak = (form: HTMLFormElement | null | undefined) => [...(form?.querySelectorAll<HTMLInputElement>('input[name="pilih"]') ?? [])].filter((x) => x.offsetParent);

function useTercentang() {
  const ref = useRef<HTMLElement>(null);
  const [jumlah, setJumlah] = useState({ n: 0, semua: 0 });
  useEffect(() => {
    const form = ref.current?.closest("form");
    const hitung = () => { const k = kotak(form); setJumlah({ n: k.filter((x) => x.checked).length, semua: k.length }); };
    const reset = () => setTimeout(hitung);
    hitung();
    form?.addEventListener("change", hitung); form?.addEventListener("reset", reset);
    return () => { form?.removeEventListener("change", hitung); form?.removeEventListener("reset", reset); };
  }, []);
  return { ref, ...jumlah };
}

export function JumlahTercentang() {
  const { ref, n } = useTercentang();
  return <span ref={ref} aria-live="polite" className={n ? "font-semibold text-slate-900" : ""}>{n ? `${n} siswa dicentang` : "Centang siswa untuk memindahkan kelas atau menonaktifkan"}</span>;
}

export function CentangSemua() {
  const { ref, n, semua } = useTercentang();
  return (
    <input ref={(e) => { ref.current = e; if (e) e.indeterminate = n > 0 && n < semua; }} type="checkbox" aria-label="Centang semua siswa di halaman ini" className="size-4 accent-utama-700"
      checked={n > 0 && n === semua} onChange={(e) => { for (const k of kotak(e.currentTarget.form)) k.checked = e.currentTarget.checked; }} />
  );
}
