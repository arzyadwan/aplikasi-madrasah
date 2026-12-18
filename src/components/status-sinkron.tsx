"use client";

import { Lencana } from "./ui/nada";
import { Tombol } from "./ui/tombol";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { bacaAntrean, hapusDariAntrean, sinkronkan } from "@/lib/antrean";
import { useAdaAntreanLama, useAntrean, useOnline } from "@/lib/hooks-klien";

const Konteks = createContext<string | null>(null);

function useKirimAntrean(penggunaId: string | null) {
  const router = useRouter();
  return useCallback(async () => {
    if (penggunaId && (await sinkronkan(penggunaId)).terkirim > 0) router.refresh();
  }, [penggunaId, router]);
}

/** Penanda di header: offline / ada data yang menunggu dikirim. Sinkron otomatis saat online. */
export function AkunSinkron({ penggunaId, children }: { penggunaId: string; children: ReactNode }) {
  const online = useOnline();
  const kirim = useKirimAntrean(penggunaId);

  useEffect(() => {
    if (!online) return;
    const coba = () => { if (bacaAntrean(penggunaId).some((x) => !x.galat)) void kirim().catch(console.error); };
    coba();
    const t = setInterval(coba, 60000);
    return () => clearInterval(t);
  }, [online, penggunaId, kirim]);

  return <Konteks.Provider key={penggunaId} value={penggunaId}>{children}</Konteks.Provider>;
}

export function StatusSinkron() {
  const penggunaId = useContext(Konteks);
  const antrean = useAntrean(penggunaId) ?? [];
  const lama = useAdaAntreanLama();
  const online = useOnline();
  const kirim = useKirimAntrean(penggunaId);
  const [buka, setBuka] = useState(false);
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState("");
  const gagal = antrean.filter((x) => x.galat).length;
  const tunggu = antrean.length - gagal;

  if (!penggunaId || (online && !antrean.length && !lama)) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setBuka((b) => !b)}
        aria-expanded={buka}
      >
        <Lencana nada={gagal ? "merah" : online ? "kuning" : "netral"}>
          {[!online && "Luring", tunggu > 0 && `${tunggu} menunggu`, gagal > 0 && `${gagal} ditolak`, lama && "Isian lama"].filter(Boolean).join(" · ")}
        </Lencana>
      </button>
      {buka && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 shadow-lg">
          <p className="mb-2 font-semibold">Data tersimpan di HP</p>
          {lama && <p className="mb-2 text-slate-600">Isian dari versi lama masih tersimpan. Hubungi operator untuk memeriksa pemilik isian sebelum mencatatnya kembali.</p>}
          {antrean.length === 0 && !lama && <p className="text-slate-500">Tidak ada data tertunda. Anda sedang luring.</p>}
          <ul className="max-h-64 space-y-2 overflow-y-auto">
            {antrean.map((x) => (
              <li key={x.id} className="rounded-lg bg-slate-50 p-2">
                <p className="font-medium">{x.label}</p>
                {x.galat ? (
                  <div className="mt-1">
                    <p className="text-xs text-red-700">Ditolak: {x.galat}</p>
                    <button className="mt-1 text-xs font-semibold text-red-700 underline"
                      onClick={() => { if (confirm("Hapus data ini dari HP?")) hapusDariAntrean(penggunaId, x.id); }}>
                      Hapus
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Akan dikirim otomatis saat ada internet.</p>
                )}
              </li>
            ))}
          </ul>
          {pesan && <p role="status" className="mt-2 text-red-700">{pesan}</p>}
          {online && tunggu > 0 && (
            <Tombol className="mt-3 w-full" disabled={proses}
              onClick={async () => {
                setProses(true);
                setPesan("");
                try { await kirim(); }
                catch (e) { setPesan((e as Error).message); }
                finally { setProses(false); }
              }}>
              {proses ? "Mengirim…" : "Kirim sekarang"}
            </Tombol>
          )}
        </div>
      )}
    </div>
  );
}
