"use client";

import { Tombol } from "@/components/ui";
import { useActionState, useRef, useState } from "react";
import { gantiSandi, type HasilAksi } from "./aksi";

function MasukanSandi({ id, label, nilai, ubah, placeholder, auto }: {
  id: string; label: string; nilai: string; ubah: (v: string) => void; placeholder: string; auto: string;
}) {
  const [lihat, setLihat] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} name={id} type={lihat ? "text" : "password"} className="masukan pr-24" autoComplete={auto}
          placeholder={placeholder} value={nilai} onChange={(e) => ubah(e.target.value)} required />
        <button type="button" onClick={() => setLihat(!lihat)} aria-label={`${lihat ? "Sembunyikan" : "Tampilkan"} ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-slate-500 hover:text-slate-800">{lihat ? "Sembunyikan" : "Tampilkan"}</button>
      </div>
    </div>
  );
}

export function FormSandi() {
  const [hasil, aksi, menunggu] = useActionState<HasilAksi, FormData>(gantiSandi, {});
  const form = useRef<HTMLFormElement>(null);
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");

  const cocok = !!ulang && ulang === baru;
  const bisa = !!lama && baru.length >= 8 && baru !== lama && cocok;

  function reset() { setLama(""); setBaru(""); setUlang(""); form.current?.reset(); }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Ganti kata sandi</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">Setelah diganti, akun ini otomatis keluar dari HP dan komputer lain.</p>
      </div>
      <form ref={form} action={aksi}>
        <div className="space-y-5 p-5">
          <MasukanSandi id="lama" label="Kata sandi lama" nilai={lama} ubah={setLama} placeholder="Masukkan kata sandi saat ini" auto="current-password" />
          <div>
            <MasukanSandi id="baru" label="Kata sandi baru" nilai={baru} ubah={setBaru} placeholder="Minimal 8 karakter" auto="new-password" />
            {baru && (baru.length < 8 || baru === lama) && <p className="mt-1.5 text-xs text-red-700">{baru.length < 8 ? `Kurang ${8 - baru.length} karakter lagi.` : "Harus berbeda dari kata sandi lama."}</p>}
          </div>
          <div>
            <MasukanSandi id="ulang" label="Ulangi kata sandi baru" nilai={ulang} ubah={setUlang} placeholder="Ketik ulang kata sandi baru" auto="new-password" />
            {ulang && <p className={`mt-1.5 text-xs ${cocok ? "text-emerald-700" : "text-red-700"}`}>{cocok ? "Kata sandi cocok." : "Belum sama dengan kata sandi baru."}</p>}
          </div>
          {hasil.pesan && (
            <p role="status" className={`rounded-lg px-3 py-2 text-sm ${hasil.ok ? "bg-utama-50 text-utama-900" : "bg-red-50 text-red-700"}`}>{hasil.pesan}</p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <Tombol type="button" varian="garis" onClick={reset}>Kosongkan</Tombol>
          <Tombol type="submit" disabled={menunggu || !bisa}>{menunggu ? "Menyimpan…" : "Simpan kata sandi"}</Tombol>
        </div>
      </form>
    </section>
  );
}
