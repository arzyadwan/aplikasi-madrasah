"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { kodeMapel } from "@/lib/mapel-pengganti";
import { aksiAdmin, angka, GalatAksi, teks } from "@/lib/aksi-admin";

export const simpanMapel = aksiAdmin(async (form) => {
  const id = teks(form, "id");
  const data = { nama: teks(form, "nama", true, 100), kode: teks(form, "kode", false, 20) || null, urutan: Math.round(angka(form, "urutan") ?? 0) };
  const kode = (data.kode ?? kodeMapel(data.nama)).toLowerCase();
  const kembar = (await db.mapel.findMany({ where: { id: { not: id } }, select: { nama: true, kode: true } })).find((m) => (m.kode ?? kodeMapel(m.nama)).toLowerCase() === kode);
  if (kembar) throw new GalatAksi(`Singkatan ${data.kode ?? kodeMapel(data.nama)} sudah dipakai ${kembar.nama}. Isi singkatan lain.`);
  if (id) {
    await db.mapel.update({ where: { id }, data });
    revalidatePath("/admin/mapel");
    redirect("/admin/mapel");
  }
  await db.mapel.create({ data });
  revalidatePath("/admin/mapel");
  return { ok: true, pesan: `${data.nama} ditambahkan.` };
});

export const hapusMapel = aksiAdmin(async (form) => {
  const id = teks(form, "id", true);
  const m = await db.mapel.findUniqueOrThrow({ where: { id }, include: { _count: { select: { jadwal: true, pertemuan: true } } } });
  if (m._count.jadwal || m._count.pertemuan) throw new GalatAksi("Mapel masih dipakai di jadwal atau jurnal.");
  await db.mapel.delete({ where: { id } });
  revalidatePath("/admin/mapel");
  return { ok: true, pesan: `${m.nama} dihapus.` };
});
