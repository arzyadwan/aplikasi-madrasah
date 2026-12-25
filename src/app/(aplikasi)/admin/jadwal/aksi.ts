"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { aksiAdmin, angka, GalatAksi, teks } from "@/lib/aksi-admin";
import { HARI_SEKOLAH, NAMA_HARI } from "@/lib/waktu";

const kembali = (kelasId: string): never => {
  revalidatePath("/admin/jadwal");
  redirect(`/admin/jadwal?kelas=${encodeURIComponent(kelasId)}`);
};

/** Menambah jadwal, atau mengubahnya bila `id` diisi. Jurnal yang sudah ada menyimpan jam dan mapelnya sendiri, jadi tidak ikut berubah. */
export const simpanJadwal = aksiAdmin(async (form) => {
  const id = teks(form, "id");
  const kelasId = teks(form, "kelasId", true);
  const mapelId = teks(form, "mapelId", true);
  const guruId = teks(form, "guruId", true);
  const hari = angka(form, "hari");
  const jamMulai = angka(form, "jamMulai");
  const jamSelesai = angka(form, "jamSelesai");
  if (hari === null || !HARI_SEKOLAH.includes(hari)) throw new GalatAksi("Pilih hari sekolah (Sabtu–Kamis).");
  if (!jamMulai || !jamSelesai || !Number.isInteger(jamMulai) || !Number.isInteger(jamSelesai) || jamMulai < 1) throw new GalatAksi("Pilih jam mulai dan jam selesai.");
  if (jamSelesai < jamMulai) throw new GalatAksi("Jam selesai tidak boleh sebelum jam mulai.");
  const jamTerakhir = (await db.jamPelajaran.aggregate({ _max: { jamKe: true } }))._max.jamKe ?? 0;
  if (jamSelesai > jamTerakhir) throw new GalatAksi(`Jam pelajaran hanya sampai jam ke-${jamTerakhir}. Tambah dulu di menu Pengaturan.`);

  const bentrok = await db.jadwal.findMany({
    where: {
      ...(id && { id: { not: id } }),
      hari,
      jamMulai: { lte: jamSelesai },
      jamSelesai: { gte: jamMulai },
      OR: [{ kelasId }, { guruId }],
    },
    include: { kelas: { select: { nama: true } }, mapel: { select: { nama: true } }, guru: { select: { nama: true } } },
  });
  const b = bentrok[0];
  if (b) {
    throw new GalatAksi(b.kelasId === kelasId
      ? `Bentrok: kelas ini sudah ada ${b.mapel.nama} pada ${NAMA_HARI[hari]} jam ${b.jamMulai}–${b.jamSelesai}.`
      : `Bentrok: ${b.guru.nama} sudah mengajar di ${b.kelas.nama} pada ${NAMA_HARI[hari]} jam ${b.jamMulai}–${b.jamSelesai}.`);
  }
  const data = { kelasId, mapelId, guruId, hari, jamMulai, jamSelesai };
  if (id) {
    if (!(await db.jadwal.updateMany({ where: { id }, data })).count) throw new GalatAksi("Jadwal ini sudah dihapus. Tutup panel lalu muat ulang halaman.");
    kembali(kelasId);
  }
  await db.jadwal.create({ data });
  revalidatePath("/admin/jadwal");
  return { ok: true, pesan: "Jadwal ditambahkan." };
});

export const hapusJadwal = aksiAdmin(async (form) => {
  const id = teks(form, "id", true);
  // Riwayat jurnal tetap tersimpan (jadwalId menjadi kosong)
  const j = await db.jadwal.findUnique({ where: { id }, select: { kelasId: true } });
  if (!j) throw new GalatAksi("Jadwal ini sudah dihapus.");
  await db.jadwal.deleteMany({ where: { id } });
  kembali(j.kelasId);
});
