"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { aksiAdmin, angka, GalatAksi, teks } from "@/lib/aksi-admin";
import { keDbDate, validTanggal } from "@/lib/waktu";

/** Tiap kartu hanya mengubah kolomnya sendiri, jadi menyimpan satu kartu tidak menimpa kartu lain. */
async function ubahPengaturan(data: Prisma.PengaturanUpdateInput) {
  const p = await db.pengaturan.findUnique({ where: { id: 1 }, select: { id: true } });
  if (!p) throw new GalatAksi("Simpan identitas madrasah dulu.");
  await db.pengaturan.update({ where: { id: 1 }, data });
  revalidatePath("/", "layout");
  return { ok: true, pesan: "Tersimpan" };
}

export const simpanIdentitas = aksiAdmin(async (form) => {
  const data = { namaMadrasah: teks(form, "namaMadrasah", true, 120), alamat: teks(form, "alamat", false, 300) || null };
  await db.pengaturan.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/", "layout");
  return { ok: true, pesan: "Tersimpan" };
});

export const simpanArea = aksiAdmin(async (form) => {
  const lat = angka(form, "lat");
  const lng = angka(form, "lng");
  if ((lat == null) !== (lng == null)) throw new GalatAksi("Isi lintang dan bujur sekaligus, atau kosongkan keduanya.");
  if (lat != null && (lat < -90 || lat > 90)) throw new GalatAksi("Lintang tidak valid.");
  if (lng != null && (lng < -180 || lng > 180)) throw new GalatAksi("Bujur tidak valid.");
  const radius = angka(form, "radiusMeter");
  if (radius == null || radius < 20 || radius > 5000) throw new GalatAksi("Jarak area absen harus 20 sampai 5.000 meter.");
  return ubahPengaturan({ lat, lng, radiusMeter: Math.round(radius) });
});

export const simpanAturanAbsen = aksiAdmin(async (form) => {
  const luar = form.get("luarArea");
  if (luar !== "terima" && luar !== "tolak") throw new GalatAksi("Pilih aturan untuk absen di luar area.");
  const hari = angka(form, "batasHari");
  if (hari == null || !Number.isInteger(hari) || hari < 1 || hari > 10) throw new GalatAksi("Batas kirim data offline harus 1 sampai 10 hari.");
  return ubahPengaturan({ tolakLuarRadius: luar === "tolak", batasSinkronJam: hari * 24 });
});

export const simpanKuota = aksiAdmin(async (form) => {
  const kuota = angka(form, "kuotaJpPerMinggu");
  if (kuota == null || !Number.isInteger(kuota) || kuota < 1 || kuota > 60) {
    throw new GalatAksi("Kuota jam mengajar harus bilangan bulat 1 sampai 60.");
  }
  return ubahPengaturan({ kuotaJpPerMinggu: kuota });
});

const POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const simpanJam = aksiAdmin(async (form) => {
  const mulai = form.getAll("mulai").map(String);
  const selesai = form.getAll("selesai").map(String);
  const data = mulai.map((m, i) => ({ jamKe: i + 1, mulai: m.trim(), selesai: (selesai[i] ?? "").trim() }))
    .filter((j) => j.mulai || j.selesai);
  if (data.some((j, i) => j.jamKe !== i + 1)) throw new GalatAksi("Baris kosong hanya boleh di bagian akhir.");
  for (const j of data) {
    if (!POLA_JAM.test(j.mulai) || !POLA_JAM.test(j.selesai) || j.selesai <= j.mulai) {
      throw new GalatAksi(`Jam ke-${j.jamKe} tidak valid (format 07:30, selesai harus setelah mulai).`);
    }
  }
  const tumpang = data.find((j, i) => i > 0 && j.mulai < data[i - 1].selesai);
  if (tumpang) throw new GalatAksi(`Jam ke-${tumpang.jamKe} mulai sebelum jam ke-${tumpang.jamKe - 1} selesai.`);
  const maksJadwal = await db.jadwal.aggregate({ _max: { jamSelesai: true } });
  if ((maksJadwal._max.jamSelesai ?? 0) > data.length) {
    throw new GalatAksi(`Masih ada jadwal sampai jam ke-${maksJadwal._max.jamSelesai}. Hapus jadwal itu dulu sebelum mengurangi jam.`);
  }
  await db.$transaction([db.jamPelajaran.deleteMany(), db.jamPelajaran.createMany({ data })]);
  revalidatePath("/admin/pengaturan");
  return { ok: true, pesan: "Tersimpan" };
});

export const simpanSemester = aksiAdmin(async (form) => {
  if (form.get("bawaan") === "on") {
    return ubahPengaturan({ ganjilMulai: null, ganjilSelesai: null, genapMulai: null, genapSelesai: null });
  }
  const [ganjilMulai, ganjilSelesai, genapMulai, genapSelesai] = ["ganjilMulai", "ganjilSelesai", "genapMulai", "genapSelesai"].map((nama) => {
    const nilai = teks(form, nama, false, 10);
    if (!nilai || !validTanggal(nilai)) throw new GalatAksi("Isi keempat tanggal semester.");
    return nilai;
  });
  if (!(ganjilMulai < ganjilSelesai && ganjilSelesai < genapMulai && genapMulai < genapSelesai)) {
    throw new GalatAksi("Urutan tanggal harus mulai ganjil, selesai ganjil, mulai genap, lalu selesai genap.");
  }
  const hari = (keDbDate(genapSelesai).getTime() - keDbDate(ganjilMulai).getTime()) / 86400000;
  if (hari > 400) throw new GalatAksi("Rentang tahun ajaran maksimal 400 hari.");
  return ubahPengaturan({
    ganjilMulai: keDbDate(ganjilMulai), ganjilSelesai: keDbDate(ganjilSelesai),
    genapMulai: keDbDate(genapMulai), genapSelesai: keDbDate(genapSelesai),
  });
});
