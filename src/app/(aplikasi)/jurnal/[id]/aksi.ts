"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aksiPeran, GalatAksi, teks } from "@/lib/aksi-admin";
import { db } from "@/lib/db";
import { bolehKoreksi, hitungKoreksi, namaBeda } from "@/lib/koreksi";
import { dariDbDate, tanggalLokal } from "@/lib/waktu";

export const koreksiKehadiran = aksiPeran(["ADMIN", "KEPALA"], "Hanya operator dan kepala madrasah yang bisa mengoreksi kehadiran.", async (form, u) => {
  const id = teks(form, "id", true);
  const p = await db.pertemuan.findUnique({
    where: { id },
    select: { tanggal: true, absensi: { select: { siswaId: true, status: true, siswa: { select: { nama: true, nis: true } } } } },
  });
  if (!p) throw new GalatAksi("Jurnal tidak ditemukan.");
  if (!bolehKoreksi(u.peran, dariDbDate(p.tanggal), tanggalLokal())) throw new GalatAksi("Kehadiran hari ini masih bisa diubah gurunya. Koreksi dibuka mulai besok.");

  const semua = p.absensi.map((a) => a.siswa);
  const kiriman = form.getAll("siswa").map(String).map((siswaId) => ({ siswaId, semula: teks(form, `semula-${siswaId}`), menjadi: teks(form, `status-${siswaId}`) }));
  const hasil = hitungKoreksi(p.absensi.map((a) => ({ siswaId: a.siswaId, nama: namaBeda(a.siswa, semua), status: a.status })), kiriman, teks(form, "alasan", false, 200));
  if ("galat" in hasil) throw new GalatAksi(hasil.galat);

  await db.$transaction(async (tx) => {
    for (const c of hasil.perubahan) {
      // Syarat status lama mencegah dua koreksi bersamaan saling menimpa
      const { count } = await tx.absensiSiswa.updateMany({
        where: { pertemuanId: id, siswaId: c.siswaId, status: c.dari },
        data: { status: c.menjadi, keterangan: c.menjadi === "H" ? null : hasil.alasan },
      });
      if (count !== 1) throw new GalatAksi("Kehadiran di jurnal ini baru saja diubah orang lain. Muat ulang halaman, lalu ulangi koreksinya.");
    }
    await tx.koreksiJurnal.create({ data: { pertemuanId: id, olehId: u.id, olehNama: u.nama, alasan: hasil.alasan, perubahan: hasil.perubahan } });
  });
  revalidatePath("/", "layout");
  redirect(`/jurnal/${id}`);
});
