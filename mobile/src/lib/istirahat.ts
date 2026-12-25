import { jamTitik, rentangWaktu } from "./waktu";

/** Satu istirahat hari ini dari server; `setelah` = nomor jam pelajaran tepat sebelumnya. */
export type Istirahat = { setelah: number; mulai: string; selesai: string };

/** Istirahat di tengah satu pelajaran, misalnya jam 2 sampai 4 yang terpotong istirahat pertama. */
export function istirahatPelajaran(waktu: string, istirahat: Istirahat[] = []): Istirahat[] {
  const [mulai, selesai] = rentangWaktu(waktu);
  return mulai && selesai ? istirahat.filter((r) => mulai < r.mulai && r.selesai < selesai) : [];
}

export function istirahatSekarang(istirahat: Istirahat[] = [], kini: string): Istirahat | null {
  return istirahat.find((r) => r.mulai <= kini && kini < r.selesai) ?? null;
}

/** "Istirahat 09.30–09.45" */
export const teksIstirahat = (r: Istirahat) => `Istirahat ${jamTitik(r.mulai)}\u2013${jamTitik(r.selesai)}`;

/** Menyelipkan istirahat di antara pelajaran yang sudah berurutan. Yang jatuh di tengah pelajaran tidak ikut, karena disebut di barisnya sendiri. */
export function selipkanIstirahat<J extends { waktu: string }>(jadwal: J[], istirahat: Istirahat[] = []): ({ pelajaran: J } | { istirahat: Istirahat })[] {
  return jadwal.flatMap((pelajaran, i) => {
    const sebelum = i > 0 ? rentangWaktu(jadwal[i - 1].waktu)[1] : undefined, mulai = rentangWaktu(pelajaran.waktu)[0];
    const jeda = sebelum && mulai ? istirahat.filter((r) => sebelum <= r.mulai && r.selesai <= mulai) : [];
    return [...jeda.map((r) => ({ istirahat: r })), { pelajaran }];
  });
}
