import { KepalaHalaman } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { akhirBulan, awalBulan, awalMinggu, keDbDate, tambahHari, tanggalLokal } from "@/lib/waktu";
import { FormLaporan } from "./form-laporan";

export const metadata: Metadata = { title: "Laporan" };

export default async function HalamanLaporan() {
  await wajibLogin(["KEPALA", "ADMIN"]);
  const t = tanggalLokal();
  const bulan = { gte: keDbDate(awalBulan(t)), lte: keDbDate(akhirBulan(t)) };
  const [kelas, jumlahGuru, jurnalBulanIni, belumDiperiksa] = await Promise.all([
    db.kelas.findMany({ select: { id: true, nama: true, _count: { select: { siswa: { where: { aktif: true } } } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
    db.pengguna.count({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } } }),
    db.pertemuan.count({ where: { tanggal: bulan } }),
    db.pertemuan.count({ where: { tanggal: bulan, diperiksaPada: null } }),
  ]);
  const sabtu = awalMinggu(t);
  const bulanLalu = tambahHari(awalBulan(t), -1);
  const preset = [
    { label: "Minggu ini", dari: sabtu, sampai: tambahHari(sabtu, 5) },
    { label: "Minggu lalu", dari: tambahHari(sabtu, -7), sampai: tambahHari(sabtu, -2) },
    { label: "Bulan ini", dari: awalBulan(t), sampai: akhirBulan(t) },
    { label: "Bulan lalu", dari: awalBulan(bulanLalu), sampai: bulanLalu },
  ];
  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman jejak={[{ label: "Lainnya" }, { label: "Laporan Excel" }]} judul="Laporan Excel" keterangan="Unduh rekap kehadiran dan jurnal mengajar dalam format Excel." />
      <FormLaporan kelas={kelas.map((k) => ({ id: k.id, nama: k.nama, siswa: k._count.siswa }))} preset={preset}
        jumlahGuru={jumlahGuru} ringkasan={{ jurnalBulanIni, belumDiperiksa }} />
    </div>
  );
}
