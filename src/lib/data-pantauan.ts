import "server-only";
import { keadaanJadwal } from "./buku";
import { db } from "./db";
import { liburTanggal } from "./data-libur";
import { semuaJadwalTanggal } from "./data-guru";
import { jamAcuan, keDbDate } from "./waktu";

/** Absensi siswa satu hari, satu baris per siswa per pertemuan. */
export function absensiSiswaTanggal(tanggal: string) {
  return db.absensiSiswa.findMany({
    where: { pertemuan: { tanggal: keDbDate(tanggal) } },
    select: {
      status: true,
      keterangan: true,
      siswa: { select: { id: true, nama: true } },
      pertemuan: { select: { kelasId: true, jamMulai: true, mapel: { select: { nama: true } } } },
    },
  });
}

/** Rekap H/S/I/A, jurnal, dan daftar siswa yang tidak hadir untuk tiap kelas pada satu hari. */
export function rekapPerKelas(
  kelas: { id: string; nama: string; _count: { siswa: number } }[],
  jadwal: Awaited<ReturnType<typeof semuaJadwalTanggal>>,
  absensiSiswa: Awaited<ReturnType<typeof absensiSiswaTanggal>>,
) {
  return kelas.map((k) => {
    const data = absensiSiswa.filter((a) => a.pertemuan.kelasId === k.id);
    const r = { H: 0, S: 0, I: 0, A: 0 };
    data.forEach((a) => r[a.status]++);
    const tidakHadir = new Map<string, { nama: string; status: string[] }>();
    data.filter((a) => a.status !== "H").forEach((a) => {
      const x = tidakHadir.get(a.siswa.id) ?? { nama: a.siswa.nama, status: [] };
      x.status.push(`${a.status} (jam ${a.pertemuan.jamMulai})`);
      tidakHadir.set(a.siswa.id, x);
    });
    const jadwalKelas = jadwal.filter((j) => j.kelas.id === k.id);
    return {
      id: k.id,
      nama: k.nama,
      jumlahSiswa: k._count.siswa,
      jadwal: jadwalKelas.length,
      terisi: jadwalKelas.filter((j) => j.pertemuan).length,
      rekap: r,
      tidakHadir: [...tidakHadir.values()],
    };
  });
}

/** Ringkasan satu hari untuk kepala madrasah (kuesioner 7.2 dan 7.3) */
export async function pantauanHarian(tanggal: string) {
  const [guru, absenGuru, jadwal, jam, absensiSiswa, kelas, libur] = await Promise.all([
    db.pengguna.findMany({
      where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } },
      select: { id: true, nama: true, peran: true },
      orderBy: { nama: "asc" },
    }),
    db.absensiGuru.findMany({ where: { tanggal: keDbDate(tanggal) } }),
    semuaJadwalTanggal(tanggal),
    db.jamPelajaran.findMany(),
    absensiSiswaTanggal(tanggal),
    db.kelas.findMany({ select: { id: true, nama: true, _count: { select: { siswa: { where: { aktif: true } } } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
    liburTanggal(tanggal),
  ]);

  const sekarang = jamAcuan(tanggal);
  const petaAbsen = new Map(absenGuru.map((a) => [a.penggunaId, a]));
  const mulaiJam = new Map(jam.map((j) => [j.jamKe, j.mulai]));
  const guruBerjadwal = new Set(jadwal.map((j) => j.guru.id));
  // Saat libur absen tidak wajib
  const belumAbsen = (libur ? [] : guru)
    .filter((g) => !petaAbsen.has(g.id))
    .map((g) => {
      const jadwalGuru = jadwal.filter((j) => j.guru.id === g.id);
      const mulaiMengajar = jadwalGuru.map((j) => mulaiJam.get(j.jamMulai)).filter((v): v is string => !!v).sort()[0] ?? null;
      return { ...g, berjadwal: guruBerjadwal.has(g.id), mulaiMengajar, sudahMulai: mulaiMengajar != null && mulaiMengajar <= sekarang };
    })
    .sort((a, b) => Number(b.berjadwal) - Number(a.berjadwal));

  // Jam pelajaran yang sudah selesai (untuk menandai jurnal yang terlambat)
  const selesaiJam = new Map(jam.map((j) => [j.jamKe, j.selesai]));
  const belumJurnal = jadwal
    .filter((j) => !j.pertemuan)
    .map((j) => ({ ...j, lewat: (selesaiJam.get(j.jamSelesai) ?? "99:99") <= sekarang }));

  // Papan kelas x jam di aplikasi HP
  const papan = jadwal.map((j) => ({
    ...j,
    keadaan: keadaanJadwal(!!j.pertemuan, mulaiJam.get(j.jamMulai), selesaiJam.get(j.jamSelesai), sekarang),
    statusGuru: petaAbsen.get(j.guru.id)?.status ?? null,
    keteranganGuru: petaAbsen.get(j.guru.id)?.keterangan ?? null,
  }));
  const jamKini = jam.find((j) => j.mulai <= sekarang && sekarang < j.selesai)?.jamKe ?? null;

  const luarArea = absenGuru.flatMap((a) => {
    const g = guru.find((x) => x.id === a.penggunaId);
    return a.dalamRadius === false && g ? [{ id: g.id, nama: g.nama, keterangan: a.keterangan }] : [];
  });

  const perKelas = rekapPerKelas(kelas, jadwal, absensiSiswa);

  const totalSiswa = absensiSiswa.length;
  const hadirSiswa = absensiSiswa.filter((a) => a.status === "H").length;

  const statusGuruAktif = { HADIR: 0, IZIN: 0, SAKIT: 0, DINAS: 0, CUTI: 0 };
  for (const g of guru) {
    const absen = petaAbsen.get(g.id);
    if (absen) statusGuruAktif[absen.status]++;
  }

  return {
    libur: libur?.nama ?? null,
    statusGuruAktif,
    guru: { total: guru.length, sudahAbsen: absenGuru.filter((a) => guru.some((g) => g.id === a.penggunaId)).length,
      hadir: absenGuru.filter((a) => a.status === "HADIR").length, luarRadius: absenGuru.filter((a) => a.dalamRadius === false).length },
    belumAbsen,
    jadwal: { total: jadwal.length, terisi: jadwal.filter((j) => j.pertemuan).length,
      belumDiperiksa: jadwal.filter((j) => j.pertemuan && !j.pertemuan.diperiksa).length },
    belumJurnal,
    papan,
    jamKe: jam.map((j) => j.jamKe).sort((a, b) => a - b),
    jamKini,
    luarArea,
    siswa: { persenHadir: totalSiswa ? Math.round((hadirSiswa / totalSiswa) * 100) : null },
    perKelas,
  };
}
