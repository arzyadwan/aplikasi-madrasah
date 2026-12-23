import { TautanTombol } from "@/components/ui";

export default function TidakDitemukan() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="font-display text-xl font-bold text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-2 mb-5 text-sm text-slate-600">Datanya mungkin sudah dihapus, atau akun Anda tidak punya akses ke data ini.</p>
      <TautanTombol href="/">Kembali ke halaman utama</TautanTombol>
    </div>
  );
}
