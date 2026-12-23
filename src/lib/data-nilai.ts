import "server-only";
import { z } from "zod";
import { db } from "./db";
import { GalatApi } from "./api";
import { bukuAbsen, pilihanBuku } from "./data-buku";
import { semesterDari } from "./buku";
import { tanggalLokal } from "./waktu";
import { hitungNilai, KOLOM, type BukuNilai, type Nilai, type Kolom } from "../../mobile/src/lib/nilai";

function daftarSemester(tanggal: string) {
  const tahun = Number(tanggal.slice(0, 4));
  return [tanggal, ...[tahun, tahun - 1].flatMap((y) => [`${y}-07-01`, `${y}-01-01`])]
    .filter((t) => t <= tanggal)
    .map(semesterDari)
    .filter((s, i, semua) => semua.findIndex((x) => x.mulai === s.mulai) === i);
}

export async function bacaBukuNilai(guruId: string, kelas: string | null, mapel: string | null, periode: string | null): Promise<BukuNilai> {
  const hari = tanggalLokal();
  const pilihan = await pilihanBuku(guruId);
  const aktif = kelas === null && mapel === null ? pilihan[0] ?? null
    : pilihan.find((p) => p.kelasId === kelas && p.mapelId === mapel) ?? null;
  if (!aktif && (kelas !== null || mapel !== null)) throw new GalatApi(403, "Kelas dan mapel ini tidak ada dalam jadwal Anda.");
  const semesterPilihan = daftarSemester(hari);
  const semester = periode === null ? semesterPilihan[0] : semesterPilihan.find((s) => s.mulai === periode);
  if (!semester) throw new GalatApi(400, "Semester tidak tersedia.");
  const dasar = { pilihan, aktif, semester: semester.mulai, semesterPilihan: semesterPilihan.map((s) => ({ mulai: s.mulai, label: `Semester ${s.ke} · ${s.tahunAjaran}` })) };
  if (!aktif) return { ...dasar, siswa: [] };
  const lingkup = { kelasId: aktif.kelasId, mapelId: aktif.mapelId, semester: semester.mulai };
  const [absen, tersimpan] = await Promise.all([
    bukuAbsen(guruId, hari < semester.akhir ? hari : semester.akhir, aktif.kelasId, aktif.mapelId),
    db.nilaiSiswa.findMany({ where: lingkup, include: { siswa: { select: { id: true, nama: true, nis: true } } } }),
  ]);
  if (absen.aktif?.kelasId !== aktif.kelasId || absen.aktif.mapelId !== aktif.mapelId) {
    throw new GalatApi(403, "Kelas dan mapel ini tidak ada dalam jadwal Anda.");
  }
  const daftar = new Map(absen.siswa.map(({ id, nama, nis, persen }) => [id, { id, nama, nis, persen, nilai: {} as Nilai }]));
  for (const baris of tersimpan) {
    const siswa = daftar.get(baris.siswaId) ?? { ...baris.siswa, persen: null, nilai: {} as Nilai };
    siswa.nilai[baris.kolom as Kolom] = Number(baris.nilai);
    daftar.set(siswa.id, siswa);
  }
  return { ...dasar, siswa: [...daftar.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id")).map((s) => ({ ...s, hasil: hitungNilai(s.nilai) })) };
}

const simpanSchema = z.object({
  kelas: z.string().min(1),
  mapel: z.string().min(1),
  semester: z.string(),
  perubahan: z.array(z.object({
    siswaId: z.string().min(1),
    kolom: z.enum(KOLOM),
    nilai: z.number().min(0).max(100).multipleOf(0.01).nullable(),
  })).min(1).max(2000),
});

export async function simpanBukuNilai(guruId: string, body: unknown) {
  const valid = simpanSchema.safeParse(body);
  if (!valid.success) throw new GalatApi(400, "Isian nilai tidak valid. Gunakan nilai 0–100 dengan maksimal dua angka desimal.");
  const { kelas, mapel, semester, perubahan } = valid.data;
  const buku = await bacaBukuNilai(guruId, kelas, mapel, semester);
  const anggota = new Set(buku.siswa.map((s) => s.id));
  if (perubahan.some((s) => !anggota.has(s.siswaId))) throw new GalatApi(403, "Siswa tidak terdaftar di buku nilai ini.");
  if (new Set(perubahan.map((s) => JSON.stringify([s.siswaId, s.kolom]))).size !== perubahan.length) throw new GalatApi(400, "Ada kolom nilai yang dikirim dua kali.");
  await db.$transaction(perubahan.map(({ siswaId, kolom, nilai }) => {
    const sel = { kelasId: kelas, mapelId: mapel, semester, siswaId, kolom };
    return nilai === null ? db.nilaiSiswa.deleteMany({ where: sel })
      : db.nilaiSiswa.upsert({
        where: { kelasId_mapelId_semester_siswaId_kolom: sel },
        create: { ...sel, nilai },
        update: { nilai },
      });
  }));
  return bacaBukuNilai(guruId, kelas, mapel, semester);
}
