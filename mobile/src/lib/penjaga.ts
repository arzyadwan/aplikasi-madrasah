/** Layar tab tidak dilepas saat ditinggalkan, jadi isian yang belum disimpan dijaga lewat bilah tab. */
type Penjaga = (lanjut: () => void) => void;

let penjaga: Penjaga | null = null;

export function pasangPenjaga(baru: Penjaga) {
  penjaga = baru;
  return () => { if (penjaga === baru) penjaga = null; };
}

export function lewatPenjaga(lanjut: () => void) {
  if (penjaga) penjaga(lanjut);
  else lanjut();
}
