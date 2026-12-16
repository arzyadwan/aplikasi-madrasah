"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aksiAdmin, GalatAksi, teks } from "@/lib/aksi-admin";
import { dicatatOperator, idCatatanOperator, periksaCatatan } from "@/lib/catat-absen";
import { db } from "@/lib/db";
import { keDbDate, tanggalLokal } from "@/lib/waktu";

const segarkan = () => { revalidatePath("/kepala/guru"); revalidatePath("/beranda"); };

/** Operator mencatat pegawai yang izin, sakit, dinas luar, atau cuti, misalnya setelah dikabari lewat telepon. */
export const catatTidakMasuk = aksiAdmin(async (form) => {
  const penggunaId = teks(form, "penggunaId", true);
  const tanggal = teks(form, "tanggal", true);
  const d = periksaCatatan({ status: teks(form, "status"), keterangan: teks(form, "keterangan", false, 300), tanggal, hariIni: tanggalLokal() });
  if (!d.boleh) throw new GalatAksi(d.alasan);

  const orang = await db.pengguna.findUnique({ where: { id: penggunaId }, select: { aktif: true } });
  if (!orang?.aktif) throw new GalatAksi("Pegawai tidak ditemukan.");
  const kunci = { penggunaId, tanggal: keDbDate(tanggal) };
  const ada = await db.absensiGuru.findUnique({ where: { penggunaId_tanggal: kunci }, select: { id: true, idKlien: true } });
  if (ada && !dicatatOperator(ada.idKlien)) throw new GalatAksi("Pegawai ini sudah absen sendiri untuk tanggal ini.");

  if (ada) await db.absensiGuru.update({ where: { id: ada.id }, data: { status: d.status, keterangan: d.keterangan } });
  else await db.absensiGuru.create({ data: { ...kunci, idKlien: idCatatanOperator(randomUUID()), status: d.status, keterangan: d.keterangan, waktuMasuk: new Date() } });
  segarkan();
  redirect(`/kepala/guru?tanggal=${tanggal}`);
});

/** Hanya catatan buatan operator yang bisa dihapus; absen yang dikirim pegawai sendiri tidak tersentuh. */
export const hapusCatatan = aksiAdmin(async (form) => {
  const tanggal = teks(form, "tanggal", true);
  const ada = await db.absensiGuru.findUnique({ where: { id: teks(form, "id", true) }, select: { id: true, idKlien: true } });
  if (!ada || !dicatatOperator(ada.idKlien)) throw new GalatAksi("Hanya catatan dari operator yang bisa dihapus.");
  await db.absensiGuru.delete({ where: { id: ada.id } });
  segarkan();
  redirect(`/kepala/guru?tanggal=${encodeURIComponent(tanggal)}`);
});
