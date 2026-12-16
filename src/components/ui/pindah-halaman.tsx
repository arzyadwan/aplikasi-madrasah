import Link from "next/link";

/** Nomor halaman di kaki daftar: halaman pertama, terakhir, dan tetangga halaman sekarang. */
export function PindahHalaman({ halaman, jumlah, alamat }: { halaman: number; jumlah: number; alamat: (halaman: number) => string }) {
  if (jumlah < 2) return null;
  const nomor = Array.from({ length: jumlah }, (_, i) => i + 1).filter((n) => n === 1 || n === jumlah || Math.abs(n - halaman) <= 1);
  const kotak = "grid h-9 min-w-9 place-items-center rounded-lg border px-2.5 text-[13px] font-medium tabular-nums";
  const tombol = (ke: number, teks: string) => ke < 1 || ke > jumlah
    ? <span aria-hidden="true" className={`${kotak} border-slate-100 text-slate-300`}>{teks}</span>
    : <Link href={alamat(ke)} className={`${kotak} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>{teks}</Link>;
  return (
    <nav aria-label="Pindah halaman" className="flex flex-wrap items-center gap-1.5">
      {tombol(halaman - 1, "Sebelumnya")}
      {nomor.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - nomor[i - 1] > 1 && <span className="text-slate-400">…</span>}
          {n === halaman
            ? <span aria-current="page" className={`${kotak} border-utama-700 bg-utama-700 text-white`}>{n}</span>
            : <Link href={alamat(n)} aria-label={`Halaman ${n}`} className={`${kotak} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>{n}</Link>}
        </span>
      ))}
      {tombol(halaman + 1, "Berikutnya")}
    </nav>
  );
}
