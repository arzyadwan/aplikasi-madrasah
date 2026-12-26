"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { aksiAdmin, angka, GalatAksi, teks } from "@/lib/aksi-admin";
import { tanggalTutup } from "@/lib/data-pengaturan";
import { periodeRekap } from "@/lib/periode";
import { bacaTempelan, jamSeharusnya, KELOMPOK, kunciNama, validBulan, type Kelompok } from "@/lib/rekap-pegawai";
import { DARI_PERAN } from "@/lib/daftar-pegawai";
import { dariDbDate, keDbDate, rentangTanggal } from "@/lib/waktu";

const bilangan = (form: FormData, kunci: string, min: number, max: number) => {
  const n = angka(form, kunci);
  if (n == null) return null;
  if (!Number.isInteger(n) || n < min || n > max) throw new GalatAksi(`Isi dengan bilangan bulat ${min} sampai ${max.toLocaleString("id-ID")}.`);
  return n;
};
const kelompok = (v: string) => { if (!KELOMPOK.includes(v as Kelompok)) throw new GalatAksi("Kelompok tidak valid."); return v as Kelompok; };
const bulanForm = (f: FormData) => { const b = teks(f, "bulan", true, 7); if (!validBulan(b)) throw new GalatAksi("Bulan tidak valid."); return b; };
const selesai = () => { revalidatePath("/laporan/pegawai"); revalidatePath("/admin/pengguna"); return { ok: true, pesan: "Tersimpan." }; };

/** Hanya menulis bila angka atau masa berlakunya berubah, supaya menyimpan isian lain tidak mengunci jam yang mengikuti jadwal. */
async function simpanJamSeharusnya(f: FormData, pegawaiId: string, bulan: string) {
  const jam = bilangan(f, "jamSeharusnya", 0, 500);
  const seterusnya = f.get("berlaku") === "seterusnya";
  const ada = await db.jamSeharusnya.findMany({ where: { pegawaiId } });
  const kini = jamSeharusnya(ada.map((x) => ({ ...x, bulan: dariDbDate(x.bulan).slice(0, 7) })), pegawaiId, bulan);
  if (jam === (kini?.jam ?? null) && (kini ? seterusnya === (kini.cara === "seterusnya") : !seterusnya || !ada.length)) return;
  const kunci = { pegawaiId, bulan: keDbDate(`${bulan}-01`) };
  await db.$transaction([
    // Ketetapan seterusnya juga berlaku untuk bulan ini, jadi ketetapan khusus bulan ini diganti
    ...(seterusnya ? [db.jamSeharusnya.deleteMany({ where: { ...kunci, seterusnya: false } })] : []),
    db.jamSeharusnya.upsert({ where: { pegawaiId_bulan_seterusnya: { ...kunci, seterusnya } }, create: { ...kunci, seterusnya, jam }, update: { jam } }),
  ]);
}

export const simpanIsian = aksiAdmin(async (f) => {
  const pegawaiId = teks(f, "pegawaiId", true); const bulan = bulanForm(f);
  const p = await db.pegawai.findUniqueOrThrow({ where: { id: pegawaiId }, select: { penggunaId: true } });
  const nilai = { wKamar: bilangan(f, "wKamar", 0, 99999999), piket: bilangan(f, "piket", 0, 99999999), pengajaranPondok: bilangan(f, "pengajaranPondok", 0, 99999999), suratTugas: bilangan(f, "suratTugas", 0, 99999999), lainLain: bilangan(f, "lainLain", 0, 99999999), ket: teks(f, "ket", false, 200) || null };
  const periode = periodeRekap(bulan, await tanggalTutup()), hari = rentangTanggal(periode.awal, periode.akhir).length;
  const hadir = p.penggunaId ? { kehadiran: null, sakit: null, izin: null, alpa: null, dinas: null, cuti: null } : { kehadiran: bilangan(f, "kehadiran", 0, 31), sakit: bilangan(f, "sakit", 0, 31), izin: bilangan(f, "izin", 0, 31), alpa: bilangan(f, "alpa", 0, 31), dinas: bilangan(f, "dinas", 0, 31), cuti: bilangan(f, "cuti", 0, 31) };
  if (!p.penggunaId && Object.values(hadir).reduce<number>((n, x) => n + (x ?? 0), 0) > hari) throw new GalatAksi(`Jumlah kehadiran tidak boleh melebihi ${hari} hari.`);
  if (p.penggunaId) await simpanJamSeharusnya(f, pegawaiId, bulan);
  const data = { ...nilai, ...hadir }; if (Object.values(data).every((v) => v == null || v === "")) await db.rekapPegawai.deleteMany({ where: { pegawaiId, bulan: keDbDate(`${bulan}-01`) } });
  else await db.rekapPegawai.upsert({ where: { pegawaiId_bulan: { pegawaiId, bulan: keDbDate(`${bulan}-01`) } }, create: { pegawaiId, bulan: keDbDate(`${bulan}-01`), ...data }, update: data });
  return selesai();
});

export const simpanTarif = aksiAdmin(async (f) => {
  const berlakuMulai = keDbDate(`${bulanForm(f)}-01`);
  const rupiah = bilangan(f, "rupiah", 1, 1000000);
  if (rupiah == null) throw new GalatAksi("Tarif wajib diisi.");
  await db.tarifJpl.upsert({ where: { berlakuMulai }, create: { berlakuMulai, rupiah }, update: { rupiah } });
  return selesai();
});

type Calon = { nama: string; kelompok: Kelompok; jabatan: string | null; tugasTambahan: string | null };

/** Tambahkan yang belum ada, di akhir kelompoknya dengan urutan asli, dan hubungkan ke akun bila namanya cocok tepat satu. */
async function tambahBanyak(calon: Calon[]) {
  return db.$transaction(async (tx) => {
    const ada = await tx.pegawai.findMany({ select: { id: true, nama: true, kelompok: true, urutan: true, penggunaId: true } });
    const akun = await tx.pengguna.findMany({ where: { aktif: true }, select: { id: true, nama: true } });
    const terpakai = new Set(ada.map((p) => p.penggunaId));
    const menurutNama = new Map(ada.map((p) => [kunciNama(p.nama), p]));
    const cariAkun = (k: string) => {
      const cocok = akun.filter((a) => kunciNama(a.nama) === k);
      if (cocok.length !== 1 || terpakai.has(cocok[0].id)) return null;
      terpakai.add(cocok[0].id);
      return cocok[0].id;
    };
    const urutan = (k: Kelompok) => Math.max(0, ...ada.filter((p) => p.kelompok === k).map((p) => p.urutan)) + 1;
    let ditambah = 0, sudah = 0, terhubung = 0;
    for (const x of calon) {
      const k = kunciNama(x.nama);
      const lama = menurutNama.get(k);
      const penggunaId = lama?.penggunaId ? null : cariAkun(k);
      if (penggunaId) terhubung++;
      if (lama) {
        sudah++;
        if (penggunaId) lama.penggunaId = (await tx.pegawai.update({ where: { id: lama.id }, data: { penggunaId } })).penggunaId;
        continue;
      }
      const baru = await tx.pegawai.create({ data: { ...x, urutan: urutan(x.kelompok), penggunaId } });
      ada.push(baru);
      menurutNama.set(k, baru);
      ditambah++;
    }
    return `${ditambah} pegawai ditambahkan, ${sudah} sudah ada, ${terhubung} terhubung ke akun.`;
  }, { timeout: 30000 });
}

export const imporPegawai = aksiAdmin(async (f) => {
  const mentah = String(f.get("teks") ?? "");
  if (mentah.length > 20000) throw new GalatAksi("Tempelan terlalu panjang. Tempel per kelompok.");
  const calon = bacaTempelan(mentah, kelompok(teks(f, "kelompok", true)));
  if (!calon.length) throw new GalatAksi("Tidak ada nama yang terbaca. Salin lagi dari kolom Nama di Excel.");
  if (calon.some((c) => c.nama.length > 120 || (c.jabatan?.length ?? 0) > 120 || (c.tugasTambahan?.length ?? 0) > 160)) throw new GalatAksi("Ada baris yang terlalu panjang. Pastikan yang disalin hanya kolom Nama, Jabatan, dan Tugas tambahan.");
  return { ...selesai(), pesan: await tambahBanyak(calon) };
});

export const ambilDariAkun = aksiAdmin(async () => {
  const akun = await db.pengguna.findMany({ where: { aktif: true, pegawai: null }, select: { nama: true, peran: true }, orderBy: { nama: "asc" } });
  return { ...selesai(), pesan: await tambahBanyak(akun.map((a) => ({ nama: a.nama, ...DARI_PERAN[a.peran], tugasTambahan: null }))) };
});
