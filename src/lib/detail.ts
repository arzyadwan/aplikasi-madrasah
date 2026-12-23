import type { StatusSiswa } from "./tipe";
import { HARI_SEKOLAH, awalMinggu, tambahHari } from "./waktu";

/** Pekan sekolah Sabtu sampai Kamis; hari di luar rentang bernilai null. */
export function pekanSekolah(dari: string, sampai: string): (string | null)[][] {
  const pekan: (string | null)[][] = [];
  for (let sabtu = awalMinggu(dari); sabtu <= sampai; sabtu = tambahHari(sabtu, 7)) {
    const hari = HARI_SEKOLAH.map((_, i) => tambahHari(sabtu, i)).map((t) => (t >= dari && t <= sampai ? t : null));
    if (hari.some(Boolean)) pekan.push(hari);
  }
  return pekan;
}

const URUTAN: readonly StatusSiswa[] = ["A", "S", "I", "H"];

/** Satu status per hari, dengan urutan yang sama dengan lembar harian di laporan Excel. */
export function ringkasPerHari(catatan: readonly { tanggal: string; status: StatusSiswa }[]) {
  const hasil = new Map<string, StatusSiswa>();
  for (const { tanggal, status } of catatan) {
    const ada = hasil.get(tanggal);
    if (!ada || URUTAN.indexOf(status) < URUTAN.indexOf(ada)) hasil.set(tanggal, status);
  }
  return hasil;
}

export type CatatanSiswa = { tanggal: string; status: StatusSiswa; keterangan: string | null; pertemuanId: string; pelajaran: string };

/** Pertemuan yang tidak dihadiri, digabung per tanggal dan status; terbaru di atas. */
export function hariTidakHadir(catatan: readonly CatatanSiswa[]) {
  const grup = new Map<string, { tanggal: string; status: StatusSiswa; pelajaran: { id: string; nama: string }[]; ket: Set<string> }>();
  for (const c of catatan) {
    if (c.status === "H") continue;
    const kunci = `${c.tanggal}|${c.status}`;
    const g = grup.get(kunci) ?? { tanggal: c.tanggal, status: c.status, pelajaran: [], ket: new Set<string>() };
    g.pelajaran.push({ id: c.pertemuanId, nama: c.pelajaran });
    if (c.keterangan) g.ket.add(c.keterangan);
    grup.set(kunci, g);
  }
  return [...grup.values()].map(({ ket, ...g }) => ({ ...g, keterangan: [...ket].join("; ") })).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}
