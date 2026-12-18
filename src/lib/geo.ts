/** Jarak dua titik GPS dalam meter (rumus haversine) */
export function jarakMeter(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}
/** Toleransi GPS yang dipakai untuk validasi absen guru. */
export function dalamRadiusAbsen(jarak: number, radiusMeter: number, akurasi?: number | null): boolean {
  return jarak <= radiusMeter + Math.min(akurasi ?? 0, 100);
}
