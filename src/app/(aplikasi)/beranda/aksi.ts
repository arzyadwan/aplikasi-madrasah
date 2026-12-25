"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aksiAdmin, GalatAksi, teks } from "@/lib/aksi-admin";
import { calonPengganti } from "@/lib/data-pengganti";
import { db } from "@/lib/db";
import { keDbDate, tanggalLokal } from "@/lib/waktu";

const kembali = (jadwalId: string) => { revalidatePath("/beranda"); redirect(`/beranda?ganti=${encodeURIComponent(jadwalId)}`); };

export const tunjukPengganti = aksiAdmin(async (form, u) => {
  const jadwalId = teks(form, "jadwalId", true), guruId = teks(form, "guruId"), tanggal = tanggalLokal();
  if (!guruId) throw new GalatAksi("Pilih salah satu guru dulu.");
  const p = await calonPengganti(jadwalId, tanggal);
  if (!p) throw new GalatAksi("Pelajaran ini tidak perlu pengganti lagi. Muat ulang halaman untuk melihat keadaan terbaru.");
  if (!p.bisa.some((c) => c.id === guruId)) throw new GalatAksi("Guru ini tidak kosong selama pelajaran itu. Pilih guru lain.");
  const kunci = { jadwalId, tanggal: keDbDate(tanggal) };
  await db.penunjukanPengganti.upsert({
    where: { jadwalId_tanggal: kunci }, create: { ...kunci, guruId, olehId: u.id }, update: { guruId, olehId: u.id },
  });
  kembali(jadwalId);
});

export const batalkanPengganti = aksiAdmin(async (form) => {
  const jadwalId = teks(form, "jadwalId", true);
  await db.penunjukanPengganti.deleteMany({ where: { jadwalId, tanggal: keDbDate(tanggalLokal()) } });
  kembali(jadwalId);
});
