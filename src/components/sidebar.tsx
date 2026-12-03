"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon, type NamaIkon } from "./ikon";

export type ItemSidebar = { href: string; label: string; ikon: NamaIkon; jumlah?: number };
export type GrupSidebar = { judul: string; item: ItemSidebar[] };

/** Menu yang aktif = awalan terpanjang yang cocok dengan alamat sekarang. */
function useAktif(semua: ItemSidebar[]) {
  const path = usePathname();
  const cocok = semua.filter((i) => path === i.href || path.startsWith(i.href + "/"));
  return cocok.sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function NavSidebar({ grup }: { grup: GrupSidebar[] }) {
  const aktif = useAktif(grup.flatMap((g) => g.item));
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-5">
      {grup.map((g) => (
        <div key={g.judul}>
          <p className="mb-1.5 px-2 text-xs text-slate-500">{g.judul}</p>
          <ul className="flex flex-col gap-0.5">
            {g.item.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={aktif === i.href ? "page" : undefined}
                  className={`flex h-9 items-center gap-2.5 rounded-lg px-2 text-sm font-medium transition-colors ${
                    aktif === i.href ? "bg-utama-50 text-utama-900" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}>
                  <Ikon nama={i.ikon} />
                  <span className="truncate">{i.label}</span>
                  {i.jumlah != null && <span className="ml-auto text-xs text-slate-500 tabular-nums">{i.jumlah}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Versi layar kecil: satu baris menu yang bisa digeser. */
export function NavGeser({ grup }: { grup: GrupSidebar[] }) {
  const semua = grup.flatMap((g) => g.item);
  const aktif = useAktif(semua);
  return (
    <nav aria-label="Menu utama" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1 whitespace-nowrap">
        {semua.map((i) => (
          <li key={i.href}>
            <Link href={i.href} aria-current={aktif === i.href ? "page" : undefined}
              className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                aktif === i.href ? "bg-utama-50 text-utama-900" : "text-slate-600 hover:bg-slate-100"
              }`}>
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
