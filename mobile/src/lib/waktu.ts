// Zona waktu Indonesia tidak memakai jam musim panas, jadi selisih UTC tetap.
const SELISIH: Record<string, number> = {
  "Asia/Jakarta": 7, "Asia/Pontianak": 7, "Asia/Makassar": 8, "Asia/Jayapura": 9,
};

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function geser(zona: string, d: Date) {
  return new Date(d.getTime() + (SELISIH[zona] ?? 8) * 3600000);
}

/** YYYY-MM-DD di zona madrasah */
export function tanggalDiZona(zona: string, d: Date = new Date()): string {
  return geser(zona, d).toISOString().slice(0, 10);
}

/** HH:MM di zona madrasah */
export function jamDiZona(zona: string, iso: string | Date): string {
  return geser(zona, typeof iso === "string" ? new Date(iso) : iso).toISOString().slice(11, 16);
}

/** Rentang jam pelajaran: "3" untuk satu JP, "1–2" untuk lebih */
export function teksJam(mulai: number, selesai: number): string {
  return mulai === selesai ? String(mulai) : `${mulai}\u2013${selesai}`;
}

export function formatTanggal(tgl: string, denganHari = true): string {
  const d = new Date(`${tgl}T00:00:00Z`);
  const s = `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return denganHari ? `${HARI[d.getUTCDay()]}, ${s}` : s;
}

/** "2026-12" -> "Desember 2026" */
export function formatBulan(bulan: string): string {
  const [tahun, ke] = bulan.split("-").map(Number);
  return `${BULAN[ke - 1]} ${tahun}`;
}

/** Bulan ini dan beberapa bulan sebelumnya, terbaru dulu ("YYYY-MM") */
export function bulanTerakhir(tgl: string, jumlah: number): string[] {
  const [tahun, ke] = tgl.split("-").map(Number);
  return Array.from({ length: jumlah }, (_, i) => new Date(Date.UTC(tahun, ke - 1 - i, 1)).toISOString().slice(0, 7));
}

export function tambahHari(tgl: string, n: number): string {
  const d = new Date(`${tgl}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Jarak dua titik GPS dalam meter (haversine) */
export function jarakMeter(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** "07:30" -> "07.30" */
export function jamTitik(jam: string | undefined): string {
  return (jam ?? "").replace(":", ".");
}

/** "07:30–08:50" -> ["07:30", "08:50"] */
export function rentangWaktu(waktu: string): [string | undefined, string | undefined] {
  const [mulai, selesai] = waktu.match(/\d{2}:\d{2}/g) ?? [];
  return [mulai, selesai];
}

/** Jam paling awal pelajaran boleh diisi, 10 menit sebelum mulai; aturannya sama dengan src/lib/aturan-isi.ts di server. */
export function jamBuka(waktu: string): string | undefined {
  const [mulai] = rentangWaktu(waktu);
  if (!mulai) return undefined;
  const menit = Math.max(0, Number(mulai.slice(0, 2)) * 60 + Number(mulai.slice(3)) - 10);
  return `${String(Math.floor(menit / 60)).padStart(2, "0")}:${String(menit % 60).padStart(2, "0")}`;
}

/** Keadaan jadwal terhadap jam "HH:MM"; aturannya sama dengan src/lib/buku.ts di server. */
export function keadaanJadwal(terisi: boolean, waktu: string, kini: string): "TERISI" | "LEWAT" | "BERJALAN" | "NANTI" {
  if (terisi) return "TERISI";
  const [mulai, selesai] = rentangWaktu(waktu);
  if (!mulai || !selesai || kini < mulai) return "NANTI";
  return selesai <= kini ? "LEWAT" : "BERJALAN";
}
