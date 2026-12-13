import type { pantauanHarian } from "@/lib/data-pantauan";

export type KelasPantauan = Awaited<ReturnType<typeof pantauanHarian>>["perKelas"][number];
export const statusSiswa = ["H", "S", "I", "A"] as const;
export const nadaStatus = { H: "hijau", S: "biru", I: "kuning", A: "merah" } as const;

export function totalKelas(kelas: KelasPantauan[]) {
  const total = { H: 0, S: 0, I: 0, A: 0, jadwal: 0, terisi: 0, siswa: 0, tidakHadir: 0 };
  for (const k of kelas) {
    for (const s of statusSiswa) total[s] += k.rekap[s];
    total.jadwal += k.jadwal;
    total.terisi += k.terisi;
    total.siswa += k.jumlahSiswa;
    total.tidakHadir += k.tidakHadir.length;
  }
  return total;
}

export function persen(nilai: number, total: number) {
  return total ? nilai * 100 / total : 0;
}
