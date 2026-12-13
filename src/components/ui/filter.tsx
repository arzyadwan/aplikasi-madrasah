import Link from "next/link";
import type { ReactNode } from "react";

type Props = { aktif: boolean; jumlah?: number; children: ReactNode } & (
  { href: string; onClick?: never } | { href?: never; onClick: () => void }
);

export function ChipFilter({ aktif, jumlah, children, href, onClick }: Props) {
  const kelas = `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${aktif ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`;
  const isi = <>{children}{jumlah !== undefined && <span className={`rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums ${aktif ? "bg-white/15" : "bg-slate-100"}`}>{jumlah}</span>}</>;
  return href !== undefined
    ? <Link href={href} aria-current={aktif ? "page" : undefined} className={kelas}>{isi}</Link>
    : <button type="button" aria-pressed={aktif} onClick={onClick} className={kelas}>{isi}</button>;
}

export function DeretChip({ children, label = "Filter", className = "" }: { children: ReactNode; label?: string; className?: string }) {
  return <div role="group" aria-label={label} className={`flex min-w-0 flex-wrap items-center gap-2 ${className}`}>{children}</div>;
}
