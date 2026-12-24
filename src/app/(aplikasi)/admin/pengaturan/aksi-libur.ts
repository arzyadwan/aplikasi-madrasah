"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aksiAdmin, GalatAksi, teks } from "@/lib/aksi-admin";
import { db } from "@/lib/db";
import { cekLibur } from "@/lib/libur";
import { dariDbDate, keDbDate } from "@/lib/waktu";

const kembali = (tanggal: string, pesan: "simpan" | "hapus") => {
  revalidatePath("/", "layout");
  redirect(`/admin/pengaturan?tab=libur&bulan=${tanggal.slice(0, 7)}&selesai=${pesan}`);
};

export const simpanLibur = aksiAdmin(async (form) => {
  const id = teks(form, "id");
  const dari = teks(form, "dari", false, 10);
  const isi = { nama: teks(form, "nama", false, 80), dari, sampai: teks(form, "sampai", false, 10) || dari };
  // Serializable: dua penyimpanan bersamaan tidak bisa menghasilkan libur yang bertabrakan
  await db.$transaction(async (tx) => {
    const lain = await tx.hariLibur.findMany({ where: id ? { id: { not: id } } : {} });
    const galat = cekLibur(isi, lain.map((l) => ({ id: l.id, nama: l.nama, dari: dariDbDate(l.dari), sampai: dariDbDate(l.sampai) })));
    if (galat) throw new GalatAksi(galat);
    const data = { nama: isi.nama, dari: keDbDate(isi.dari), sampai: keDbDate(isi.sampai) };
    if (!id) await tx.hariLibur.create({ data });
    else if (!(await tx.hariLibur.updateMany({ where: { id }, data })).count) throw new GalatAksi("Libur ini sudah dihapus. Tutup panel lalu muat ulang halaman.");
  }, { isolationLevel: "Serializable" });
  kembali(isi.dari, "simpan");
});

export const hapusLibur = aksiAdmin(async (form) => {
  const id = teks(form, "id", true);
  const l = await db.hariLibur.findUnique({ where: { id } });
  if (!l) throw new GalatAksi("Libur ini sudah dihapus.");
  await db.hariLibur.deleteMany({ where: { id } });
  kembali(dariDbDate(l.dari), "hapus");
});
