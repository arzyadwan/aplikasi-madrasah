import "server-only";
import ExcelJS from "exceljs";
import { rekapPegawai } from "./data-rekap-pegawai";
import { FONT, TINGGI_BARIS, W, isi, jumlahBaris, pasangLogo } from "./excel-gaya";
import { NAMA_APLIKASI } from "./merek";
import { LABEL_KELOMPOK } from "./rekap-pegawai";
import { formatRentang, formatTanggal, namaBulan as teksBulan } from "./waktu";

type Kolom = { judul: string; lebar: number; rata?: "left" | "right" };
/** Urutan dan letak kolom A–W sama dengan rekapan Excel madrasah. */
const KOLOM: Kolom[] = [
  { judul: "NO.", lebar: 5 }, { judul: "NAMA GURU/PEGAWAI", lebar: 35, rata: "left" }, { judul: "JABATAN", lebar: 25, rata: "left" }, { judul: "TUGAS TAMBAHAN", lebar: 18, rata: "left" },
  { judul: "JPL PERPEKAN", lebar: 10 }, { judul: "JPL SEHARUSNYA", lebar: 12.5 }, { judul: "JPL TERLAKSANA", lebar: 12 }, { judul: "JPL PENGGANTI", lebar: 11 }, { judul: "JPL TERLAKSANA + JPL PENGGANTI", lebar: 15.5 },
  { judul: "GAJI JPL", lebar: 16, rata: "right" }, { judul: "KEHADIRAN", lebar: 11 }, { judul: "PERSENTASE KEHADIRAN", lebar: 12.5 },
  { judul: "W. KAMAR", lebar: 8 }, { judul: "PIKET", lebar: 7 }, { judul: "PENGAJARAN PONDOK", lebar: 12.5 }, { judul: "SURAT TUGAS", lebar: 8 }, { judul: "LAIN-LAIN", lebar: 8 },
  { judul: "S", lebar: 4.5 }, { judul: "I", lebar: 4.5 }, { judul: "A", lebar: 4.5 }, { judul: "DL", lebar: 4.5 }, { judul: "CT", lebar: 4.5 }, { judul: "KET.", lebar: 17, rata: "left" },
];
const N = KOLOM.length;
/** Garis pemisah di kanan: identitas, JPL, gaji, kehadiran, isian, absensi */
const PEMISAH = new Set([4, 9, 10, 12, 17, 22]);
/** A4 lanskap dalam poin, dikurangi margin. Skala dihitung sendiri karena Excel mengabaikan batas halaman buatan bila memakai "muat satu halaman". */
const KERTAS = { lebar: 841 - 0.6 * 72, tinggi: 595 - 0.9 * 72 };
const SKALA = Math.floor((KERTAS.lebar / KOLOM.reduce((n, k) => n + (k.lebar * 7 + 5) * 0.75, 0)) * 98);
const huruf = (c: number) => String.fromCharCode(64 + c);

/** Rekap bulanan pegawai: susunan rekapan Excel madrasah dengan tampilan yang lebih mudah dibaca dan dicetak. */
export async function laporanPegawai(bulan: string) {
  const data = await rekapPegawai(bulan);
  const namaBulan = teksBulan(bulan);
  const wb = new ExcelJS.Workbook();
  wb.creator = NAMA_APLIKASI;
  wb.created = new Date();
  const ws = wb.addWorksheet(namaBulan, {
    properties: { tabColor: { argb: W.tua }, defaultRowHeight: TINGGI_BARIS },
    pageSetup: {
      paperSize: 9, orientation: "landscape", horizontalCentered: true, scale: SKALA, printTitlesRow: "4:7",
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.5, header: 0.2, footer: 0.25 },
    },
    headerFooter: { oddFooter: `&L&8Rekap pegawai ${namaBulan}&R&8Halaman &P dari &N` },
    views: [{ state: "frozen", ySplit: 7, showGridLines: false, zoomScale: 90 }],
  });
  ws.columns = KOLOM.map((k) => ({ width: k.lebar }));

  // Kop
  const kop: [string, number, string, number][] = [
    ["REKAPAN DAFTAR HADIR PEGAWAI", 18, W.tua, 28], ["PONDOK PESANTREN AL-IKHLAS LAMBUYA KONAWE", 12, W.teks, 20], [`BULAN : ${namaBulan} (${formatRentang(data.awal, data.akhir)})`, 12, W.teks, 24],
  ];
  kop.forEach(([teks, size, argb, tinggi], i) => {
    ws.mergeCells(i + 1, 1, i + 1, N);
    const c = ws.getCell(i + 1, 1);
    c.value = teks;
    c.font = { name: FONT, size, bold: true, color: { argb } };
    c.alignment = { horizontal: "center", vertical: i === 2 ? "top" : "middle" };
    ws.getRow(i + 1).height = tinggi;
  });
  await pasangLogo(wb, ws, 76);

  // Judul tabel, baris 4–7
  for (let r = 4; r <= 7; r++) for (let c = 1; c <= N; c++) {
    const s = ws.getCell(r, c);
    const nomor = r === 5 && c >= 5 && c <= 22;
    s.fill = isi(nomor ? W.muda : r === 4 || c <= 4 || c === N ? W.tua : W.sedang);
    s.font = { name: FONT, size: nomor ? 9 : 10, bold: !nomor, color: { argb: nomor ? W.tua : W.putih } };
    s.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    s.border = { top: { style: "thin", color: { argb: W.pemisah } }, bottom: { style: r === 7 ? "double" : "thin", color: { argb: r === 7 ? W.tua : W.pemisah } }, left: { style: "thin", color: { argb: W.pemisah } }, right: { style: "thin", color: { argb: W.pemisah } } };
  }
  const gabung = (rentang: string, teks: string) => { ws.mergeCells(rentang); ws.getCell(rentang.split(":")[0]).value = teks; };
  for (const c of [1, 2, 3, 4, N]) gabung(`${huruf(c)}4:${huruf(c)}7`, KOLOM[c - 1].judul);
  gabung("E4:V4", "REKAPAN");
  for (let c = 5; c <= 17; c++) {
    ws.getCell(5, c).value = `(${c - 4})`;
    gabung(`${huruf(c)}6:${huruf(c)}7`, KOLOM[c - 1].judul);
  }
  gabung("R5:V5", "(14)");
  gabung("R6:V6", "ABSENSI");
  for (let c = 18; c <= 22; c++) ws.getCell(7, c).value = KOLOM[c - 1].judul;
  [20, 16, 28, 24].forEach((t, i) => { ws.getRow(4 + i).height = t; });

  const gaya = (r: ExcelJS.Row, jenis: "isi" | "kelompok" | "total") => {
    const warna = jenis === "total" ? W.putih : jenis === "kelompok" ? W.tua : W.teks;
    for (let c = 1; c <= N; c++) {
      const s = r.getCell(c);
      s.font = { name: FONT, size: jenis === "total" ? 12 : 11, bold: jenis !== "isi" || c === 10, color: { argb: jenis === "isi" && (c === 1 || c === 3 || c === 4 || c === N) ? W.redup : warna } };
      if (jenis !== "isi") s.fill = isi(jenis === "total" ? W.tua : W.muda);
      s.alignment = { vertical: "middle", horizontal: KOLOM[c - 1].rata ?? "center", wrapText: jenis === "isi" && (c === 2 || c === 3 || c === 4 || c === N), ...(KOLOM[c - 1].rata ? { indent: 1 } : {}) };
      const tepi = { style: "thin" as const, color: { argb: W.garis } };
      const tegak = { style: "thin" as const, color: { argb: W.pemisah } };
      s.border = { bottom: tepi, ...(c === 1 ? { left: tegak } : {}), ...(PEMISAH.has(c) || c === N ? { right: tegak } : jenis === "isi" ? { right: tepi } : {}) };
    }
    r.getCell(10).numFmt = "#,##0";
    r.getCell(12).numFmt = "0%";
  };
  // Subtotal memakai SUBTOTAL agar baris TOTAL tidak menghitung jumlah kelompok dua kali
  const jumlahkan = (r: ExcelJS.Row, dari: number, sampai: number, nilai: Record<number, number | null>) => {
    for (const [c, result] of Object.entries(nilai)) if (result != null) r.getCell(Number(c)).value = { formula: `SUBTOTAL(9,${huruf(Number(c))}${dari}:${huruf(Number(c))}${sampai})`, result };
  };

  const awalKelompok: number[] = [];
  for (const k of data.kelompok) {
    const judul = ws.addRow(["", `${LABEL_KELOMPOK[k.kelompok].toUpperCase()}  (${k.baris.length} orang)`]);
    gaya(judul, "kelompok");
    awalKelompok.push(judul.number);
    judul.height = 24;
    for (const p of k.baris) {
      const r = ws.addRow([p.no, p.nama, p.jabatan, p.tugasTambahan, p.jplPekan, p.jplSeharusnya, p.jplTerlaksana, p.jplMengganti || null, null, null, p.kehadiran, null,
        p.wKamar, p.piket, p.pengajaranPondok, p.suratTugas, p.lainLain, p.sakit || null, p.izin || null, p.alpa || null, p.dinas || null, p.cuti || null, p.ket]);
      gaya(r, "isi");
      if (p.gaji != null) r.getCell(10).value = { formula: `I${r.number}*${data.tarif}`, result: p.gaji };
      if (p.jplJumlah != null) r.getCell(9).value = { formula: `G${r.number}+H${r.number}`, result: p.jplJumlah };
      if (p.kehadiran != null) r.getCell(11).numFmt = `0" ${p.satuan}"`;
      const pembagi = p.satuan === "hari" ? data.hariKerja : data.berjalan ? p.jplSampaiKini : `F${r.number}`;
      if (p.persen != null) r.getCell(12).value = { formula: `MIN(1,K${r.number}/${pembagi})`, result: p.persen };
      r.height = TINGGI_BARIS + 15 * (Math.max(...[2, 3, 4, N].map((c) => jumlahBaris(r.getCell(c).text, KOLOM[c - 1].lebar))) - 1);
    }
    if (k.baris.some((p) => p.jplJumlah != null)) {
      const t = (f: "jplSeharusnya" | "jplTerlaksana" | "jplMengganti" | "jplJumlah" | "gaji") => k.baris.reduce((n, p) => n + (p[f] ?? 0), 0);
      jumlahkan(judul, judul.number + 1, ws.rowCount, { 6: t("jplSeharusnya"), 7: t("jplTerlaksana"), 8: t("jplMengganti") || null, 9: t("jplJumlah"), 10: data.tarif == null ? null : t("gaji") });
    }
  }
  const akhir = ws.rowCount;
  const total = ws.addRow(["", "TOTAL"]);
  gaya(total, "total");
  total.height = 28;
  if (akhir > 7) {
    jumlahkan(total, 8, akhir, { 6: data.total.jplSeharusnya, 7: data.total.jplTerlaksana, 8: data.total.jplMengganti, 9: data.total.jplJumlah, 10: data.total.gaji });
    total.getCell(10).numFmt = '"Rp"#,##0';
    const tandai = (kolom: string, rumus: string, argb: string) => ws.addConditionalFormatting({ ref: `${kolom}8:${kolom}${akhir}`, rules: [{ type: "expression", priority: 1, formulae: [rumus], style: { font: { bold: true, color: { argb } } } }] });
    tandai("T", "AND(ISNUMBER($A8),$T8>0)", W.merah);
    // Sebelum ditutup hampir semua jam masih di bawah jam sebulan penuh, jadi belum ditandai
    if (!data.berjalan) tandai("G", "AND(ISNUMBER($A8),ISNUMBER($G8),$G8<$F8)", W.jingga);
  }

  ws.addRow([]).height = 8;
  const catatan = (teks: string) => {
    const r = ws.addRow(["", teks]);
    r.getCell(2).font = { name: FONT, size: 10, color: { argb: W.redup } };
    r.height = 16;
  };
  catatan("S = sakit, I = izin, A = alpa, DL = dinas luar, CT = cuti");
  catatan(`JPL pengganti dihitung di luar JPL seharusnya. ${data.tarif == null ? "Tarif per jam belum diatur." : `Gaji JPL = (JPL terlaksana + JPL pengganti) x Rp${data.tarif.toLocaleString("id-ID")}.`}`);
  catatan(`Kehadiran yang mengajar dihitung dari jam: JPL terlaksana dibagi JPL seharusnya. Pegawai lain dari hari: dibagi ${data.hariKerja} hari kerja (Sabtu sampai Kamis${data.hariLibur ? `, tanpa ${data.hariLibur} hari libur` : ""}).`);
  catatan(data.berjalan ? `Bulan ini belum ditutup. Jam dan kehadiran dihitung sampai ${formatTanggal(data.sampai, false)}, persentasenya dibanding jam yang harinya sudah lewat.` : "JPL terlaksana berwarna jingga bila kurang dari yang seharusnya.");
  // Ganti halaman di batas kelompok bila kelompok berikutnya tidak muat utuh di sisa halaman
  const tinggi = (dari: number, sampai: number) => { let n = 0; for (let r = dari; r <= sampai; r++) n += ws.getRow(r).height ?? TINGGI_BARIS; return n; };
  const muat = (KERTAS.tinggi * 100) / SKALA - tinggi(4, 7);
  let terpakai = tinggi(1, 3);
  awalKelompok.forEach((awal, i) => {
    const h = tinggi(awal, (awalKelompok[i + 1] ?? ws.rowCount + 1) - 1);
    if (i > 0 && terpakai + h > muat && (h <= muat || muat - terpakai < 100)) { ws.getRow(awal - 1).addPageBreak(); terpakai = 0; }
    terpakai = (terpakai + h) % muat;
  });
  ws.pageSetup.printArea = `A1:W${ws.rowCount}`;
  return { wb, nama: `rekap-pegawai-${bulan}.xlsx` };
}
