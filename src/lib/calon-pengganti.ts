import { pilihanMapelPengganti } from "./mapel-pengganti";

type Rentang = { jamMulai: number; jamSelesai: number };
type Mapel = { id: string; nama: string };
export type BahanCalon = {
  sasaran: Rentang & { kelasId: string; mapelId: string; guruId: string };
  guru: readonly { id: string; nama: string; absen: "HADIR" | "IZIN" | "SAKIT" | "DINAS" | "CUTI" | null }[];
  /** Semua yang mengisi jam guru pada hari itu: jadwal tetap, penunjukan lain, dan jurnal pengganti yang sudah diisi. */
  sibuk: readonly (Rentang & { guruId: string })[];
  jadwalPekan: readonly { guruId: string; kelasId: string; mapelId: string }[];
  /** Berapa kali tiap guru sudah menggantikan bulan ini */
  kaliGanti: ReadonlyMap<string, number>;
  mapel: readonly Mapel[];
};
/** `mapel` null: tidak punya jadwal tetap, jadi dipilih saat mengisi jurnal. */
export type Calon = { id: string; nama: string; mapel: string | null; biasa: boolean; belumDatang: boolean; kali: number };

/** Lama pelajaran bebas, jadi guru baru bisa menggantikan bila kosong di setiap jamnya, dari jamMulai sampai jamSelesai. */
export function hitungCalon({ sasaran: s, guru, sibuk, jadwalPekan, kaliGanti, mapel }: BahanCalon) {
  const jam = Array.from({ length: s.jamSelesai - s.jamMulai + 1 }, (_, i) => s.jamMulai + i);
  const mapelJadwal = mapel.find((m) => m.id === s.mapelId);
  const bisa: Calon[] = [], sebagian: { id: string; nama: string; jamKosong: number[] }[] = [];
  for (const g of guru) {
    if (g.id === s.guruId || (g.absen && g.absen !== "HADIR")) continue;
    const milik = sibuk.filter((x) => x.guruId === g.id);
    const kosong = jam.filter((n) => !milik.some((x) => x.jamMulai <= n && n <= x.jamSelesai));
    if (kosong.length < jam.length) {
      if (kosong.length) sebagian.push({ id: g.id, nama: g.nama, jamKosong: kosong });
      continue;
    }
    const jadwalSaya = jadwalPekan.filter((x) => x.guruId === g.id);
    const awal = mapelJadwal ? pilihanMapelPengganti({ mapelJadwal, kelasId: s.kelasId, jadwalSaya, semua: mapel }).awal : null;
    bisa.push({
      id: g.id, nama: g.nama, mapel: mapel.find((m) => m.id === awal)?.nama ?? null,
      biasa: jadwalSaya.some((x) => x.kelasId === s.kelasId), belumDatang: !g.absen, kali: kaliGanti.get(g.id) ?? 0,
    });
  }
  bisa.sort((a, b) => +a.belumDatang - +b.belumDatang || +b.biasa - +a.biasa || a.kali - b.kali || a.nama.localeCompare(b.nama, "id"));
  return { bisa, sebagian };
}

export const teksJam = (mulai: number, selesai: number) => (mulai === selesai ? `jam ${mulai}` : `jam ${mulai}–${selesai}`);

/** "0812-3456 7890" -> "6281234567890"; null bila bukan nomor HP Indonesia yang lengkap. */
export function nomorWa(noHp: string | null): string | null {
  const angka = (noHp ?? "").replace(/\D/g, "").replace(/^(?:62|0)/, "");
  return /^8\d{8,11}$/.test(angka) ? `62${angka}` : null;
}

export function pesanPengganti(p: Rentang & { nama: string; guru: string; kelas: string; waktu: string; mapel: string | null }) {
  return `Assalamu'alaikum, ${p.nama}. Mohon menggantikan ${p.guru} di kelas ${p.kelas}, ${teksJam(p.jamMulai, p.jamSelesai)} (${p.waktu})${p.mapel ? `, dengan mapel ${p.mapel}` : ""}. Absen siswa dan jurnal diisi dari menu Guru pengganti di aplikasi. Terima kasih.`;
}
