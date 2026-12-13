import { Panel } from "@/components/ui";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { halamanAwal, penggunaSaatIni } from "@/lib/auth";
import { FormLogin } from "./form-login";
import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";

export const metadata: Metadata = { title: "Masuk" };

export default async function HalamanLogin() {
  const u = await penggunaSaatIni();
  if (u) redirect(halamanAwal(u));
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-madrasah.png" alt="Logo Al-Ikhlas" width={64} height={64} className="mx-auto mb-3 h-16 w-16" />
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">{NAMA_APLIKASI}</h1>
          <p className="mt-1 text-[12.5px] text-slate-500">{NAMA_SEKOLAH} · Kehadiran dan jurnal mengajar</p>
        </div>
        <Panel judul="Masuk">
          <FormLogin />
        </Panel>
        <p className="mt-4 text-center text-xs text-slate-500">
          Lupa kata sandi? Hubungi operator atau TU madrasah.
        </p>
      </div>
    </main>
  );
}
