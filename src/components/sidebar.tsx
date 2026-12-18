"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Ikon, type NamaIkon } from "./ikon";
import { itemAktif } from "@/lib/menu";

/** `jumlah` hanya untuk hal yang perlu ditindak (mis. jurnal belum diperiksa); `ketJumlah` menjelaskannya. */
export type ItemSidebar = { href: string; label: string; ikon: NamaIkon; jumlah?: number; ketJumlah?: string; cocok?: readonly string[] };
const labelLengkap = (i: ItemSidebar) => (i.jumlah ? `${i.label} · ${i.jumlah} ${i.ketJumlah ?? ""}`.trim() : i.label);
export type GrupSidebar = { judul: string; item: ItemSidebar[] };

export function NavSidebar({ grup, aktif, ringkas = false, onPilih }: { grup: GrupSidebar[]; aktif?: string; ringkas?: boolean; onPilih?: () => void }) {
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-5">
      {grup.map((g) => (
        <div key={g.judul}>
          {ringkas ? <hr className="mx-2 mb-2 border-slate-100" /> : <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">{g.judul}</p>}
          <ul className="flex flex-col gap-0.5">
            {g.item.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={aktif === i.href ? "page" : undefined} onClick={onPilih}
                  title={ringkas ? labelLengkap(i) : undefined} aria-label={ringkas ? labelLengkap(i) : undefined}
                  className={`relative flex h-9 items-center gap-2.5 rounded-lg ${ringkas ? "justify-center px-0" : "px-2.5"} text-[13px] font-medium transition-colors ${
                    aktif === i.href ? `bg-utama-50 font-semibold text-utama-700 ${ringkas ? "" : "before:absolute before:inset-y-1.5 before:-left-3 before:w-[3px] before:rounded-r before:bg-utama-700"}` : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}>
                  <Ikon nama={i.ikon} className="size-4" />
                  {!ringkas && <span className="truncate">{i.label}</span>}
                  {!ringkas && !!i.jumlah && <span className="ml-auto rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">{i.jumlah}</span>}
                  {ringkas && !!i.jumlah && <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500" />}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}


function langgananLipat(cb: () => void) {
  window.addEventListener("sidebar_lipat", cb);
  return () => window.removeEventListener("sidebar_lipat", cb);
}

/**
 * Sidebar kiri yang bisa dilipat jadi lajur ikon. `lainnya` = halaman tanpa menu yang judulnya tetap tampil di bar atas HP.
 * Desktop: lebar 240px ⇄ 64px (diingat di perangkat); tombol lipat di bawah, logo membuka kembali. HP: bar atas dengan hamburger, menu meluncur dari kiri.
 */
export function KerangkaSidebar({ grup, lainnya = [], merek, logo, profil, profilRingkas, status, children }: {
  grup: GrupSidebar[]; lainnya?: ItemSidebar[]; merek: ReactNode; logo: ReactNode; profil: ReactNode; profilRingkas: ReactNode; status: ReactNode; children: ReactNode;
}) {
  const lipat = useSyncExternalStore(langgananLipat, () => localStorage.getItem("sidebar_lipat") === "1", () => false);
  const path = usePathname();
  // Panel HP terbuka hanya untuk halaman tempat ia dibuka: pindah halaman = otomatis tertutup
  const [bukaDi, setBukaDi] = useState<string | null>(null);
  const bukaHp = bukaDi === path;
  const panelHp = useRef<HTMLDialogElement>(null);
  const pembukaHp = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!bukaHp) panelHp.current?.close();
  }, [bukaHp]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const tutupDiDesktop = () => { if (desktop.matches) panelHp.current?.close(); };
    desktop.addEventListener("change", tutupDiDesktop);
    return () => desktop.removeEventListener("change", tutupDiDesktop);
  }, []);
  const semuaItem = [...grup.flatMap((g) => g.item), ...lainnya];
  const aktif = itemAktif(path, semuaItem);
  const judulAktif = semuaItem.find((i) => i.href === aktif)?.label ?? "";
  function bukaMenuHp() {
    panelHp.current?.showModal();
    setBukaDi(path);
  }
  const ubahLipat = () => { localStorage.setItem("sidebar_lipat", lipat ? "0" : "1"); window.dispatchEvent(new Event("sidebar_lipat")); };

  const ikonPanel = (buka: boolean) => (
    <svg viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9 4.5v15" /><path d={buka ? "M13 10l2 2-2 2" : "M15 10l-2 2 2 2"} />
    </svg>
  );
  const ringkasDesktop = lipat;

  return (
    <div className={`min-h-screen lg:grid lg:transition-[grid-template-columns] ${ringkasDesktop ? "lg:grid-cols-[64px_minmax(0,1fr)]" : "lg:grid-cols-[240px_minmax(0,1fr)]"}`}>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen flex-col overflow-hidden border-r border-slate-200 bg-white lg:flex">
        <div className={`flex h-16 shrink-0 items-center border-b border-slate-100 ${ringkasDesktop ? "justify-center px-2" : "px-4"}`}>
          {ringkasDesktop
            ? <button type="button" onClick={ubahLipat} aria-label="Buka menu" title="Buka menu" className="grid size-10 place-items-center rounded-lg hover:bg-slate-100">{logo}</button>
            : merek}
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto py-4 ${ringkasDesktop ? "px-2" : "px-3"}`}><NavSidebar grup={grup} aktif={aktif} ringkas={ringkasDesktop} /></div>
        <div className={`border-t border-slate-200/80 py-2 ${ringkasDesktop ? "px-2" : "px-3"}`}>
          <button type="button" onClick={ubahLipat} aria-label={ringkasDesktop ? "Buka menu" : "Lipat menu"} title={ringkasDesktop ? "Buka menu" : "Lipat menu"}
            className={`flex h-8 w-full items-center gap-2.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 ${ringkasDesktop ? "justify-center" : "px-2.5"}`}>
            {ikonPanel(ringkasDesktop)}{!ringkasDesktop && "Lipat menu"}
          </button>
        </div>
        {ringkasDesktop ? profilRingkas : profil}
      </aside>

      {/* HP: bar atas tipis (hamburger · nama halaman · status) + panel menu dari kiri */}
      <div className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-slate-200/80 bg-white pr-3 pl-1.5 lg:hidden">
        <button ref={pembukaHp} type="button" onClick={bukaMenuHp} aria-label="Buka menu" aria-expanded={bukaHp} aria-controls="menu-ponsel"
          className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{judulAktif}</p>
        {status}
      </div>
      <dialog id="menu-ponsel" ref={panelHp} aria-label="Menu utama"
        onClose={() => { setBukaDi(null); pembukaHp.current?.focus(); }}
        onClick={(e) => { if (e.target === e.currentTarget) panelHp.current?.close(); }}
        className="fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-none w-[280px] max-w-[85vw] bg-white p-0 shadow-xl backdrop:bg-slate-900/30 lg:hidden">
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-100 pr-2 pl-4">
            {merek}
            <button type="button" onClick={() => panelHp.current?.close()} aria-label="Tutup menu"
              className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">
              <Ikon nama="tutup" className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4"><NavSidebar grup={grup} aktif={aktif} onPilih={() => panelHp.current?.close()} /></div>
          {profil}
        </div>
      </dialog>

      {children}
    </div>
  );
}
