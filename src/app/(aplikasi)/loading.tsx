/** Kerangka memuat yang langsung tampil saat berpindah halaman; bentuknya meniru header, kartu angka, dan panel daftar. */
function Balok({ className = "" }: { className?: string }) {
  return <div className={`rounded-md bg-slate-200/70 ${className}`} />;
}

export default function Memuat() {
  return (
    <div role="status" aria-live="polite" className="min-w-0 motion-safe:animate-pulse">
      <span className="sr-only">Memuat halaman…</span>

      <div className="-mx-4 -mt-5 mb-5 border-b border-slate-200 bg-white px-4 py-4 lg:-mx-8 lg:-mt-7 lg:mb-6 lg:px-8 lg:py-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Balok className="h-3 w-28" />
            <Balok className="h-6 w-48" />
            <Balok className="h-3.5 w-64 max-w-full" />
          </div>
          <div className="flex gap-2">
            <Balok className="h-9 w-28" />
            <Balok className="h-9 w-32" />
          </div>
        </div>
      </div>

      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <Balok className="h-3.5 w-24" />
              <Balok className="h-6 w-16" />
              <Balok className="h-1.5 w-full" />
              <Balok className="h-3 w-3/4" />
            </div>
          ))}
        </div>

        <div className="overflow-clip rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
            <Balok className="h-4 w-40" />
            <div className="hidden gap-2 sm:flex">
              <Balok className="h-7 w-20 rounded-full" />
              <Balok className="h-7 w-24 rounded-full" />
              <Balok className="h-7 w-20 rounded-full" />
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3 px-4 py-3.5 lg:grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_6rem] lg:gap-5">
                <Balok className="size-9 rounded-full" />
                <div className="space-y-2">
                  <Balok className="h-3.5 w-2/3" />
                  <Balok className="h-3 w-1/2" />
                </div>
                <Balok className="hidden h-3.5 w-3/4 lg:block" />
                <Balok className="hidden h-3.5 w-1/2 lg:block" />
                <Balok className="hidden h-6 w-20 justify-self-end rounded-full lg:block" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
