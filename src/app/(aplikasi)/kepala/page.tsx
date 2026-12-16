import { redirect } from "next/navigation";
import { validTanggal } from "@/lib/waktu";

/** Alamat lama Pantauan harian; sekarang menyatu dengan Beranda. */
export default async function AlihkanKeBeranda({ searchParams }: PageProps<"/kepala">) {
  const { tanggal } = await searchParams;
  redirect(validTanggal(tanggal) ? `/beranda?tanggal=${tanggal}` : "/beranda");
}
