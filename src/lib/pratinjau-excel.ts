import type ExcelJS from "exceljs";

export type KolomPratinjau = { judul: string; kiri: boolean };
export type LembarPratinjau = { nama: string; kolom: KolomPratinjau[]; baris: string[][]; /** Jumlah baris data seluruhnya */ jumlah: number };

const tanggal = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function tulisan(sel: ExcelJS.Cell): string {
  const v = sel.value;
  const n = v && typeof v === "object" && "result" in v ? v.result : v;
  if (n == null) return "";
  if (n instanceof Date) return tanggal.format(n);
  if (typeof n === "number") return sel.numFmt?.includes("%") ? `${Math.round(n * 100)}%` : n.toLocaleString("id-ID");
  return String(n);
}

/**
 * Beberapa baris pertama tiap lembar, dibaca dari buku Excel yang sama dengan yang diunduh.
 * Baris judul = baris terakhir yang dibekukan; tabel berakhir di baris kosong sebelum catatan.
 */
export function pratinjau(wb: ExcelJS.Workbook, batas = 15): LembarPratinjau[] {
  return wb.worksheets.map((ws) => {
    const beku = ws.views[0];
    const judul = (beku && "ySplit" in beku && beku.ySplit) || 1;
    const nomor = Array.from({ length: ws.columnCount }, (_, i) => i + 1);
    const kosong = (r: number) => nomor.every((c) => ws.getCell(r, c).value == null);
    let akhir = judul;
    while (akhir < ws.rowCount && !kosong(akhir + 1)) akhir++;
    if (akhir > judul && ws.getCell(akhir, 2).value === "TOTAL") akhir--;
    const isi = Array.from({ length: Math.min(batas, akhir - judul) }, (_, i) => judul + 1 + i);
    return {
      nama: ws.name,
      kolom: nomor.map((c) => ({ judul: tulisan(ws.getCell(judul, c)), kiri: isi.length > 0 && ws.getCell(isi[0], c).alignment?.horizontal === "left" })),
      baris: isi.map((r) => nomor.map((c) => tulisan(ws.getCell(r, c)))),
      jumlah: akhir - judul,
    };
  });
}
