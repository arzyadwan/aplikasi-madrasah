"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Peran } from "@prisma/client";
import { jpPertemuan } from "@/lib/jam-mengajar";
import { db } from "@/lib/db";
import { aksiAdmin, angka, GalatAksi, teks } from "@/lib/aksi-admin";
import { KELOMPOK, type Kelompok } from "@/lib/rekap-pegawai";

const PERAN: Peran[] = ["GURU", "KEPALA", "ADMIN"];

function sandiAcak() {
  return randomBytes(5).toString("base64url").replace(/[-_]/g, "x").slice(0, 8);
}

function segarkan() {
  revalidatePath("/admin/pengguna");
  revalidatePath("/laporan/pegawai");
}

function bacaAkun(form: FormData) {
  const username = teks(form, "username", false, 40).toLowerCase();
  if (!/^[a-z0-9._]{3,40}$/.test(username)) throw new GalatAksi("Nama pengguna 3–40 huruf kecil/angka, boleh titik atau garis bawah.");
  const peran = teks(form, "peran") as Peran;
  if (!PERAN.includes(peran)) throw new GalatAksi("Peran tidak valid.");
  return { username, peran, nip: teks(form, "nip", false, 30) || null, noHp: teks(form, "noHp", false, 20) || null };
}

/**
 * Satu formulir untuk satu orang: data pegawai (rekap honor) dan akun aplikasinya.
 * Keadaan orang dibaca dari database; `caraAkun` hanya berlaku bagi yang memang belum punya akun.
 */
export const simpanOrang = aksiAdmin(async (form, saya) => {
  const id = teks(form, "id", false, 100);
  const nama = teks(form, "nama", true, 120);
  const kelompok = teks(form, "kelompok") as Kelompok;
  if (!KELOMPOK.includes(kelompok)) throw new GalatAksi("Kelompok tidak valid.");
  const urutan = angka(form, "urutan");
  if (urutan != null && (!Number.isInteger(urutan) || urutan < 0 || urutan > 999)) throw new GalatAksi("Urutan diisi bilangan bulat 0 sampai 999.");
  const data = { nama, kelompok, jabatan: teks(form, "jabatan", false, 120) || null, tugasTambahan: teks(form, "tugasTambahan", false, 160) || null };

  const akun = id ? await db.pengguna.findUnique({ where: { id }, include: { pegawai: true } }) : null;
  const pegawai = akun ? akun.pegawai : id ? await db.pegawai.findUnique({ where: { id } }) : null;
  if (id && !akun && !pegawai) throw new GalatAksi("Pegawai tidak ditemukan. Muat ulang halaman ini.");
  if (!akun && pegawai?.penggunaId) throw new GalatAksi("Pegawai ini sudah punya akun. Muat ulang halaman ini.");

  const cara = akun ? "sudah" : teks(form, "caraAkun");
  if (!["sudah", "tanpa", "baru", "hubungkan"].includes(cara) || (cara === "sudah" && !akun) || (cara === "hubungkan" && !pegawai)) throw new GalatAksi("Pilihan akun tidak valid.");
  const dataAkun = cara === "sudah" || cara === "baru" ? bacaAkun(form) : null;
  if (akun?.id === saya.id && dataAkun!.peran !== "ADMIN") throw new GalatAksi("Anda tidak bisa mengubah peran akun sendiri. Minta operator lain melakukannya.");
  const akunId = cara === "hubungkan" ? teks(form, "akunId", true, 100) : null;
  const sandi = cara === "baru" ? teks(form, "sandi", false, 100) || sandiAcak() : "";
  if (cara === "baru" && sandi.length < 6) throw new GalatAksi("Kata sandi awal minimal 6 karakter.");
  const passwordHash = sandi && await bcrypt.hash(sandi, 10);

  await db.$transaction(async (tx) => {
    let penggunaId = akun?.id ?? null;
    if (akun) await tx.pengguna.update({ where: { id: akun.id }, data: { nama, ...dataAkun! } });
    else if (cara === "baru") penggunaId = (await tx.pengguna.create({ data: { nama, ...dataAkun!, passwordHash } })).id;
    else if (akunId) {
      const tujuan = await tx.pengguna.findUnique({ where: { id: akunId }, select: { pegawai: { select: { nama: true } } } });
      if (!tujuan) throw new GalatAksi("Akun tidak ditemukan.");
      if (tujuan.pegawai) throw new GalatAksi(`Akun itu sudah terhubung dengan ${tujuan.pegawai.nama}.`);
      await tx.pengguna.update({ where: { id: akunId }, data: { nama } });
      penggunaId = akunId;
    }

    if (pegawai) {
      await tx.pegawai.update({ where: { id: pegawai.id }, data: { ...data, urutan: urutan ?? pegawai.urutan, aktif: form.get("aktif") === "on", penggunaId } });
    } else {
      const akhir = urutan ?? ((await tx.pegawai.aggregate({ where: { kelompok }, _max: { urutan: true } }))._max.urutan ?? -1) + 1;
      await tx.pegawai.create({ data: { ...data, urutan: akhir, aktif: akun?.aktif ?? true, penggunaId } });
    }
  });

  segarkan();
  if (cara === "baru") return { ok: true, pesan: `Akun ${dataAkun!.username} dibuat. Kata sandi awal: ${sandi} (minta yang bersangkutan menggantinya setelah login).` };
  if (!id) return { ok: true, pesan: `${nama} ditambahkan.` };
  redirect("/admin/pengguna");
});

/** Untuk akun yang terhubung ke orang yang salah: akun dan data pegawai tetap ada, hanya tidak lagi terhubung. */
export const pisahkanAkun = aksiAdmin(async (form) => {
  await db.pegawai.update({ where: { id: teks(form, "pegawaiId", true) }, data: { penggunaId: null } });
  segarkan();
  redirect("/admin/pengguna");
});

export const resetSandi = aksiAdmin(async (form) => {
  const id = teks(form, "id", true);
  const sandi = sandiAcak();
  const u = await db.pengguna.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(sandi, 10), versiSesi: { increment: 1 } },
  });
  return { ok: true, pesan: `Kata sandi baru untuk ${u.username}: ${sandi}` };
});

export const ubahAktif = aksiAdmin(async (form, saya) => {
  const id = teks(form, "id", true);
  if (id === saya.id) throw new GalatAksi("Anda tidak bisa menonaktifkan akun sendiri.");
  const u = await db.pengguna.findUniqueOrThrow({ where: { id }, include: { jadwal: { select: { jamMulai: true, jamSelesai: true } } } });
  await db.pengguna.update({ where: { id }, data: { aktif: !u.aktif, versiSesi: { increment: 1 } } });
  segarkan();
  const jam = u.jadwal.reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0);
  return { ok: true, pesan: u.aktif ? `${u.nama} dinonaktifkan.${jam ? ` Masih ada ${jam} jam pelajaran atas namanya di jadwal. Pindahkan ke guru lain.` : ""}` : `${u.nama} diaktifkan kembali.` };
});
