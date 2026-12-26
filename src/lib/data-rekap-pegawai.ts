import "server-only";

import { db } from "./db";
import { daftarLibur } from "./data-libur";
import { tanggalTutup } from "./data-pengaturan";
import { periodeRekap } from "./periode";
import { hitungRekapPegawai, type DataRekap } from "./rekap-pegawai";
import { dariDbDate, keDbDate, tanggalLokal } from "./waktu";

/** `penggunaId` membatasi data yang dibaca ke satu orang. */
async function muat(bulan: string, penggunaId?: string): Promise<DataRekap> {
  const tutup = await tanggalTutup();
  const { awal, akhir } = periodeRekap(bulan, tutup);
  const tanggal = { gte: keDbDate(awal), lte: keDbDate(akhir) }, bulanDb = keDbDate(`${bulan}-01`), pegawaiSaja = penggunaId ? { pegawai: { penggunaId } } : {};
  const [pegawai, jadwal, pertemuan, absensi, manual, seharusnya, tarif, mulai, libur] = await Promise.all([
    db.pegawai.findMany({ where: { penggunaId }, orderBy: [{ kelompok: "asc" }, { urutan: "asc" }, { nama: "asc" }] }),
    db.jadwal.findMany({ where: { guruId: penggunaId }, select: { guruId: true, hari: true, jamMulai: true, jamSelesai: true } }),
    db.pertemuan.findMany({ where: { guruId: penggunaId, tanggal }, select: { guruId: true, tanggal: true, jamMulai: true, jamSelesai: true, pengganti: true } }),
    db.absensiGuru.findMany({ where: { penggunaId, tanggal }, select: { penggunaId: true, tanggal: true, status: true } }),
    db.rekapPegawai.findMany({ where: { ...pegawaiSaja, bulan: bulanDb } }),
    db.jamSeharusnya.findMany({ where: { ...pegawaiSaja, bulan: { lte: bulanDb } } }),
    db.tarifJpl.findMany({ orderBy: { berlakuMulai: "asc" } }),
    db.absensiGuru.findFirst({ orderBy: { tanggal: "asc" }, select: { tanggal: true } }),
    daftarLibur(),
  ]);
  return {
    bulan, tutup, hariIni: tanggalLokal(), mulaiAbsen: mulai ? dariDbDate(mulai.tanggal) : null, pegawai, jadwal, manual, libur,
    pertemuan: pertemuan.map((p) => ({ ...p, tanggal: dariDbDate(p.tanggal) })),
    absensi: absensi.map((a) => ({ ...a, tanggal: dariDbDate(a.tanggal) })),
    seharusnya: seharusnya.map((x) => ({ ...x, bulan: dariDbDate(x.bulan).slice(0, 7) })),
    tarif: tarif.map((t) => ({ ...t, berlakuMulai: dariDbDate(t.berlakuMulai) })),
  };
}

export const rekapPegawai = async (bulan: string) => hitungRekapPegawai(await muat(bulan));

/** Jam satu orang pada bulan rekap, sama dengan barisnya di rekap honor. Yang belum masuk rekap tetap dihitung dari jadwal dan jurnalnya. */
export async function jamPegawai(bulan: string, akun: { id: string; nama: string }) {
  const data = await muat(bulan, akun.id);
  const pegawai = data.pegawai[0] ?? { id: akun.id, nama: akun.nama, kelompok: "GURU" as const, urutan: 0, jabatan: null, tugasTambahan: null, penggunaId: akun.id };
  const hasil = hitungRekapPegawai({ ...data, pegawai: [{ ...pegawai, aktif: true }] });
  return { ...hasil.kelompok[0].baris[0], awal: hasil.awal, akhir: hasil.akhir, berjalan: hasil.berjalan };
}
