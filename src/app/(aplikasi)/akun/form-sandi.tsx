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

  const syarat = [
    ["Minimal 8 karakter", baru.length >= 8],
    ["Huruf besar & kecil", /[a-z]/.test(baru) && /[A-Z]/.test(baru)],
    ["Mengandung angka", /\d/.test(baru)],
    ["Berbeda dari sandi lama", !!baru && baru !== lama],
  ] as const;
  const skor = baru ? syarat.filter(([, ok]) => ok).length : 0;
  const labelSkor = ["Belum diisi", "Lemah", "Cukup", "Baik", "Kuat"][skor];
  const warnaSkor = ["bg-slate-200", "bg-red-500", "bg-amber-500", "bg-emerald-500", "bg-utama-700"][skor];
  const cocok = !!ulang && ulang === baru;
  const bisa = !!lama && baru.length >= 8 && cocok;

  function reset() { setLama(""); setBaru(""); setUlang(""); form.current?.reset(); }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Ganti kata sandi</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">Gunakan kata sandi yang kuat dan berbeda dari akun lain untuk menjaga keamanan data madrasah.</p>
      </div>
      <form ref={form} action={aksi}>
        <div className="space-y-5 p-5">
          <MasukanSandi id="lama" label="Kata sandi lama" nilai={lama} ubah={setLama} placeholder="Masukkan kata sandi saat ini" auto="current-password" />
          <div className="space-y-3">
            <MasukanSandi id="baru" label="Kata sandi baru" nilai={baru} ubah={setBaru} placeholder="Minimal 8 karakter" auto="new-password" />
            <div>
              <p className="mb-1.5 flex justify-between text-xs text-slate-500">Kekuatan kata sandi<span className="font-semibold text-slate-700">{labelSkor}</span></p>
              <div className="grid grid-cols-4 gap-1.5">{[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 rounded-full ${i <= skor ? warnaSkor : "bg-slate-200"}`} />)}</div>
            </div>
            <ul className="grid gap-x-5 gap-y-1.5 text-xs sm:grid-cols-2">
              {syarat.map(([label, ok]) => (
                <li key={label} className={`flex items-center gap-2 ${ok ? "text-emerald-700" : "text-slate-500"}`}>
                  <span className={`size-1.5 rounded-full ${ok ? "bg-emerald-600" : "bg-slate-300"}`} />{label}
                </li>
              ))}
            </ul>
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
          <Tombol type="button" varian="garis" onClick={reset}>Reset</Tombol>
          <Tombol type="submit" disabled={menunggu || !bisa}>{menunggu ? "Menyimpan…" : "Simpan kata sandi"}</Tombol>
        </div>
      </form>
    </section>
  );
}
