import "server-only";

import { db } from "./db";
import { daftarLibur } from "./data-libur";
import { hitungRekapPegawai, type DataRekap } from "./rekap-pegawai";
import { akhirBulan, dariDbDate, keDbDate, tanggalLokal } from "./waktu";

export async function rekapPegawai(bulan: string) {
  const awal = `${bulan}-01`;
  const akhir = akhirBulan(awal);
  const [pegawai, jadwal, pertemuan, absensi, manual, tarif, mulai, libur] = await Promise.all([
    db.pegawai.findMany({ orderBy: [{ kelompok: "asc" }, { urutan: "asc" }, { nama: "asc" }] }),
    db.jadwal.findMany({ select: { guruId: true, hari: true, jamMulai: true, jamSelesai: true } }),
    db.pertemuan.findMany({ where: { tanggal: { gte: keDbDate(awal), lte: keDbDate(akhir) } }, select: { guruId: true, tanggal: true, jamMulai: true, jamSelesai: true, pengganti: true } }),
    db.absensiGuru.findMany({ where: { tanggal: { gte: keDbDate(awal), lte: keDbDate(akhir) } }, select: { penggunaId: true, tanggal: true, status: true } }),
    db.rekapPegawai.findMany({ where: { bulan: keDbDate(awal) } }),
    db.tarifJpl.findMany({ orderBy: { berlakuMulai: "asc" } }),
    db.absensiGuru.findFirst({ orderBy: { tanggal: "asc" }, select: { tanggal: true } }),
    daftarLibur(),
  ]);
  const data: DataRekap = {
    bulan, hariIni: tanggalLokal(), mulaiAbsen: mulai ? dariDbDate(mulai.tanggal) : null,
    pegawai, jadwal, pertemuan: pertemuan.map((p) => ({ ...p, tanggal: dariDbDate(p.tanggal) })),
    absensi: absensi.map((a) => ({ ...a, tanggal: dariDbDate(a.tanggal) })), manual, tarif: tarif.map((t) => ({ ...t, berlakuMulai: dariDbDate(t.berlakuMulai) })), libur,
  };
  return hitungRekapPegawai(data);
}
