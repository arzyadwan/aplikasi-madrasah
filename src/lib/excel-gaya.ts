import "server-only";
import { readFile } from "fs/promises";
import path from "path";
import ExcelJS from "exceljs";

/** Warna dan bentuk yang dipakai bersama oleh semua unduhan Excel. */
export const W = {
  tua: "FF005A31", sedang: "FF0B6B40", muda: "FFE3F1E9", garis: "FFD5DDD8", pemisah: "FF7FA893",
  teks: "FF1B2A22", redup: "FF66756C", pudar: "FFB4BEB8", merah: "FFB42318", jingga: "FFB45309", putih: "FFFFFFFF",
};
export const FONT = "Calibri";
export const TINGGI_BARIS = 21;
export const isi = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

/** Perkiraan jumlah baris teks dalam sel; huruf besar lebih lebar. Excel tidak menyesuaikan tinggi baris sendiri untuk berkas yang dibuat program. */
export const jumlahBaris = (teks: string, lebar: number) =>
  teks.split("\n").reduce((n, baris) => n + Math.max(1, Math.ceil([...baris].reduce((m, h) => m + (/[A-Z]/.test(h) ? 1.3 : 1), 0) / (lebar - 3))), 0);

export async function pasangLogo(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, ukuran: number) {
  const logo = await readFile(path.join(process.cwd(), "public", "logo-madrasah.png")).catch(() => null);
  if (logo) ws.addImage(wb.addImage({ buffer: logo as never, extension: "png" }), { tl: { col: 0.35, row: 0.3 }, ext: { width: ukuran, height: ukuran }, editAs: "oneCell" });
}

export type Kolom = { judul: string; lebar: number; rata?: "left" | "right" | "center"; format?: string; redup?: boolean; tebal?: boolean; /** garis pemisah di kanan kolom */ pemisah?: boolean };
/** Judul yang membentang di atas beberapa kolom, nomor kolom mulai dari 1 */
export type Induk = { judul: string; dari: number; sampai: number };
type Opsi = { nama: string; kop: string[]; kolom: Kolom[]; induk?: Induk[][]; arah: "portrait" | "landscape"; /** Muat dalam satu halaman cetak; hanya untuk tabel yang tetap terbaca setelah dikecilkan */ satuHalaman?: boolean };

const sisi = (argb: string, style: ExcelJS.BorderStyle = "thin") => ({ style, color: { argb } });

/** Lembar berkop dengan kepala tabel hijau. `induk` menambah baris judul kelompok di atas judul kolom. */
export async function lembar(wb: ExcelJS.Workbook, { nama, kop, kolom, induk = [], arah, satuHalaman = false }: Opsi) {
  const N = kolom.length;
  const barisInduk = kop.length + 2;
  const barisJudul = barisInduk + induk.length;
  const ws = wb.addWorksheet(nama, {
    properties: { tabColor: { argb: W.tua }, defaultRowHeight: TINGGI_BARIS },
    pageSetup: {
      paperSize: 9, orientation: arah, horizontalCentered: true, fitToPage: true, fitToWidth: 1, fitToHeight: satuHalaman ? 1 : 0,
      printTitlesRow: `${barisInduk}:${barisJudul}`,
      margins: { left: 0.4, right: 0.4, top: 0.45, bottom: 0.55, header: 0.2, footer: 0.25 },
    },
    headerFooter: { oddFooter: `&L&8${kop[1].replace(/&/g, "&&")}&R&8Halaman &P dari &N` },
    // Hanya baris yang ditahan: menahan kolom memunculkan garis Excel yang memotong kop
    views: [{ state: "frozen", ySplit: barisJudul, showGridLines: false }],
  });
  ws.columns = kolom.map((k) => ({ width: k.lebar }));

  kop.forEach((teks, i) => {
    const c = ws.getCell(i + 1, 1);
    c.value = teks;
    c.font = { name: FONT, size: i === 1 ? 17 : 11, bold: i < 2, color: { argb: i === 1 ? W.tua : i === 0 ? W.teks : W.redup } };
    c.alignment = { horizontal: "left", vertical: "middle", indent: 9 };
    ws.getRow(i + 1).height = i === 1 ? 26 : 18;
  });
  ws.getRow(kop.length + 1).height = 10;
  await pasangLogo(wb, ws, 66);

  for (let r = barisInduk; r <= barisJudul; r++) for (let c = 1; c <= N; c++) {
    const s = ws.getCell(r, c);
    const diBawahInduk = r > barisInduk && induk[0]?.some((g) => c >= g.dari && c <= g.sampai);
    s.fill = isi(diBawahInduk ? W.sedang : W.tua);
    s.font = { name: FONT, size: 11, bold: true, color: { argb: W.putih } };
    s.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    s.border = { top: sisi(W.pemisah), bottom: sisi(W.pemisah), left: sisi(W.pemisah), right: sisi(W.pemisah) };
  }
  const tertutup = new Set<number>();
  induk.forEach((baris, i) => {
    ws.getRow(barisInduk + i).height = 20;
    for (const g of baris) {
      if (g.sampai > g.dari) ws.mergeCells(barisInduk + i, g.dari, barisInduk + i, g.sampai);
      ws.getCell(barisInduk + i, g.dari).value = g.judul;
      for (let c = g.dari; c <= g.sampai; c++) tertutup.add(c);
    }
  });
  kolom.forEach((k, i) => {
    if (induk.length && !tertutup.has(i + 1)) ws.mergeCells(barisInduk, i + 1, barisJudul, i + 1);
    ws.getCell(tertutup.has(i + 1) ? barisJudul : barisInduk, i + 1).value = k.judul;
  });
  const barisTerbanyak = Math.max(...kolom.map((k, i) => (induk.length && !tertutup.has(i + 1) ? 1 : k.judul.length > k.lebar - 1 ? 2 : 1)));
  ws.getRow(barisJudul).height = barisTerbanyak > 1 ? 34 : 24;

  const awal = barisJudul + 1;
  const hias = (r: ExcelJS.Row, total = false) => {
    kolom.forEach((k, i) => {
      const s = r.getCell(i + 1);
      s.font = { name: FONT, size: 11, bold: total || !!k.tebal, color: { argb: total ? W.putih : k.redup ? W.redup : W.teks } };
      if (total) s.fill = isi(W.tua);
      s.alignment = { vertical: "middle", horizontal: k.rata ?? "center", wrapText: !total && k.rata === "left", ...(k.rata === "left" || k.rata === "right" ? { indent: 1 } : {}) };
      s.border = { bottom: sisi(W.garis), right: sisi(k.pemisah || i === N - 1 ? W.pemisah : total ? W.tua : W.garis), ...(i === 0 ? { left: sisi(W.pemisah) } : {}) };
      if (k.format) s.numFmt = k.format;
    });
  };
  return {
    ws, awal,
    baris(nilai: ExcelJS.CellValue[]) {
      const r = ws.addRow(nilai);
      hias(r);
      r.height = TINGGI_BARIS + 15 * (Math.max(1, ...kolom.map((k, i) => (k.rata === "left" && typeof nilai[i] === "string" ? jumlahBaris(nilai[i] as string, k.lebar) : 1))) - 1);
      return r;
    },
    /** Baris jumlah di bawah tabel. `nilai`: hasil per nomor kolom, dijumlahkan lagi oleh Excel lewat rumus. */
    total(nilai: Record<number, number>, persen?: { kolom: number; rumus: (baris: number) => string; hasil: number | null }) {
      const akhir = ws.rowCount;
      const r = ws.addRow([]);
      r.getCell(2).value = "TOTAL";
      hias(r, true);
      r.height = 26;
      for (const [c, result] of Object.entries(nilai)) {
        const h = ws.getColumn(Number(c)).letter;
        r.getCell(Number(c)).value = { formula: `SUM(${h}${awal}:${h}${akhir})`, result };
      }
      if (persen && persen.hasil != null) r.getCell(persen.kolom).value = { formula: persen.rumus(r.number), result: persen.hasil };
    },
    /** Angka nol dipudarkan supaya angka yang berarti langsung terlihat */
    pudarkanNol(dari: number, sampai: number) {
      tandai(ws, awal, dari, sampai, (sel) => `AND(ISNUMBER(${sel}),${sel}=0)`, { font: { color: { argb: W.pudar } } });
    },
    sorot(kolomKe: number, argb: string) {
      tandai(ws, awal, kolomKe, kolomKe, (sel) => `AND(ISNUMBER(${sel}),${sel}>0)`, { font: { bold: true, color: { argb } } });
    },
    batang(kolomKe: number) {
      if (ws.rowCount < awal) return;
      const h = ws.getColumn(kolomKe).letter;
      const aturan = { type: "dataBar", priority: 9, cfvo: [{ type: "num", value: 0 }, { type: "num", value: 1 }], color: { argb: "FF9BD3B4" }, gradient: false, border: false };
      ws.addConditionalFormatting({ ref: `${h}${awal}:${h}${ws.rowCount}`, rules: [aturan as unknown as ExcelJS.ConditionalFormattingRule] });
    },
    catatan(teks: string[]) {
      ws.addRow([]).height = 8;
      for (const t of teks) {
        const r = ws.addRow([t]);
        r.getCell(1).font = { name: FONT, size: 10, color: { argb: W.redup } };
        r.getCell(1).alignment = { vertical: "middle", indent: 1 };
        r.height = 16;
      }
    },
  };
}

function tandai(ws: ExcelJS.Worksheet, awal: number, dari: number, sampai: number, rumus: (sel: string) => string, style: Partial<ExcelJS.Style>) {
  if (ws.rowCount < awal) return;
  const a = ws.getColumn(dari).letter;
  ws.addConditionalFormatting({ ref: `${a}${awal}:${ws.getColumn(sampai).letter}${ws.rowCount}`, rules: [{ type: "expression", priority: 2, formulae: [rumus(`${a}${awal}`)], style }] });
}

/** Warna kode kehadiran, sama artinya dengan warna di aplikasi. Ikut berubah bila kodenya disunting di Excel. */
const WARNA_KODE: Record<string, [latar: string, teks: string]> = {
  H: ["FFEAF6EF", "FF0B6B40"], S: ["FFDCEBFB", "FF1D4F91"], I: ["FFEBE3F8", "FF5B3A99"], A: ["FFFBDCD8", "FFB42318"], D: ["FFFCEBC8", "FF8A5300"], C: ["FFE4E7E5", "FF46544C"], "-": ["FFFBDCD8", "FFB42318"],
};
export function warnaiKode(ws: ExcelJS.Worksheet, awal: number, dari: number, sampai: number) {
  if (ws.rowCount < awal || sampai < dari) return;
  const a = ws.getColumn(dari).letter;
  ws.addConditionalFormatting({
    ref: `${a}${awal}:${ws.getColumn(sampai).letter}${ws.rowCount}`,
    rules: Object.entries(WARNA_KODE).map(([k, [latar, teks]], i) => ({
      type: "expression" as const, priority: i + 1, formulae: [`${a}${awal}="${k}"`],
      style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: latar } } as ExcelJS.Fill, font: { bold: k !== "H", color: { argb: teks } } },
    })),
  });
}
