import "server-only";
import { db } from "./db";
import { semuaJadwalTanggal } from "./data-guru";
import { jamLokal, keDbDate, tanggalLokal } from "./waktu";

export type StatusSel = "terisi" | "pengganti" | "berlangsung" | "belum-absen" | "tanpa-guru" | "terlambat" | "nanti";
export type Sel = { status: StatusSel; mapel: string; guru: string; tidakHadir: number; keterangan?: string };
/** Satu sel papan: mapel yang menempati jam pelajaran jamMulai..jamSelesai, atau kosong. */
export type SelPapan = { jamMulai: number; jamSelesai: number; isi: Sel | null };
export type Blok = { jamMulai: number; jamSelesai: number; mulai: string; selesai: string; kini: boolean };

const LABEL_GURU = { IZIN: "izin", SAKIT: "sakit", DINAS: "dinas luar" } as const;

/** Nama tanpa gelar di belakang koma, mis. "Sitti Rahmawati, S.Pd." -> "Sitti Rahmawati" */
export const tanpaGelar = (nama: string) => nama.split(",")[0].trim();

const GELAR_DEPAN = /^(?:(?:Drs|Dra|Dr|Hj|H|Ustzh|Ustz|Ust|Ir)\.\s*)+/i;
const AWALAN = new Set(["andi", "wa", "ode", "la", "laode", "muh.", "moh.", "m.", "muhammad", "ahmad"]);
/** Nama panggilan singkat: "Ust. Muhammad Ridwan, S.Q." -> "Ridwan", "Muh. Yusran" -> "Yusran", "Wa Ode Siti Marlina" -> "Siti". */
export function panggilan(nama: string): string {
  const kata = tanpaGelar(nama).replace(GELAR_DEPAN, "").split(/\s+/).filter(Boolean);
  return kata.find((k, i) => !AWALAN.has(k.toLowerCase()) || i === kata.length - 1) ?? kata[0] ?? nama;
}

/** Ringkasan satu hari untuk Beranda operator: angka utama, papan jadwal kelas x jam, dan hal yang perlu ditindaklanjuti. */
export async function berandaOperator(tanggal: string) {
  const [jadwal, jam, guru, absenGuru, kelas] = await Promise.all([
    semuaJadwalTanggal(tanggal),
    db.jamPelajaran.findMany({ orderBy: { jamKe: "asc" } }),
    db.pengguna.findMany({ where: { aktif: true, peran: { in: ["GURU", "KEPALA"] } }, select: { id: true, nama: true } }),
    db.absensiGuru.findMany({ where: { tanggal: keDbDate(tanggal) }, select: { penggunaId: true, status: true, dalamRadius: true, keterangan: true } }),
    db.kelas.findMany({ select: { id: true, nama: true, _count: { select: { siswa: { where: { aktif: true } } } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
  ]);

  const hariIni = tanggalLokal();
  const sekarang = tanggal === hariIni ? jamLokal() : tanggal < hariIni ? "99:99" : "00:00";
  const mulaiJam = new Map(jam.map((j) => [j.jamKe, j.mulai]));
  const selesaiJam = new Map(jam.map((j) => [j.jamKe, j.selesai]));
  const absen = new Map(absenGuru.map((a) => [a.penggunaId, a]));

  // Kolom papan = tiap jam pelajaran dari jam pertama s.d. jam terakhir yang terjadwal hari ini.
  // Mapel yang memakai beberapa jam pelajaran menempati beberapa kolom sekaligus.
  const jamAwal = Math.min(...jadwal.map((j) => j.jamMulai)), jamAkhir = Math.max(...jadwal.map((j) => j.jamSelesai));
  const blok: Blok[] = jam.filter((j) => j.jamKe >= jamAwal && j.jamKe <= jamAkhir)
    .map((j) => ({ jamMulai: j.jamKe, jamSelesai: j.jamKe, mulai: j.mulai, selesai: j.selesai, kini: j.mulai <= sekarang && sekarang < j.selesai }));
  const blokKini = blok.find((b) => b.kini) ?? null;

  const papan = kelas.map((k) => {
    const sel: SelPapan[] = [];
    for (let i = 0; i < blok.length;) {
      const j = jadwal.find((x) => x.kelas.id === k.id && x.jamMulai <= blok[i].jamMulai && blok[i].jamMulai <= x.jamSelesai);
      if (!j) { sel.push({ jamMulai: blok[i].jamMulai, jamSelesai: blok[i].jamMulai, isi: null }); i++; continue; }
      const akhir = Math.min(j.jamSelesai, jamAkhir), span = akhir - blok[i].jamMulai + 1;
      sel.push({ jamMulai: blok[i].jamMulai, jamSelesai: akhir, isi: isiSel(j) });
      i += span;
    }
    return { id: k.id, nama: k.nama, siswa: k._count.siswa, sel };
  });

  function isiSel(j: (typeof jadwal)[number]): Sel {
      const b = { mulai: mulaiJam.get(j.jamMulai) ?? "", selesai: selesaiJam.get(j.jamSelesai) ?? "" };
      const mapel = j.mapel.nama, namaGuru = tanpaGelar(j.guru.nama);
      if (j.pertemuan) {
        const r = j.pertemuan.rekap;
        const tidakHadir = r.S + r.I + r.A;
        if (j.pertemuan.pengganti) {
          const a = absen.get(j.guru.id);
          const alasan = a && a.status !== "HADIR" ? ` · ${LABEL_GURU[a.status]}` : "";
          return { status: "pengganti", mapel, guru: tanpaGelar(j.pertemuan.namaGuru), tidakHadir, keterangan: `Ganti ${panggilan(j.guru.nama)}${alasan}` };
        }
        return { status: "terisi", mapel, guru: namaGuru, tidakHadir };
      }
      const a = absen.get(j.guru.id);
      const sudahMulai = b.mulai <= sekarang, sudahSelesai = b.selesai <= sekarang;
      if (!sudahMulai) return { status: "nanti", mapel, guru: namaGuru, tidakHadir: 0 };
      if (a && a.status !== "HADIR") return { status: "tanpa-guru", mapel, guru: namaGuru, tidakHadir: 0, keterangan: `Guru ${LABEL_GURU[a.status]}, belum ada pengganti` };
      if (sudahSelesai) return { status: "terlambat", mapel, guru: namaGuru, tidakHadir: 0, keterangan: "Jurnal belum diisi" };
      if (!a) return { status: "belum-absen", mapel, guru: namaGuru, tidakHadir: 0, keterangan: "Guru belum absen" };
      return { status: "berlangsung", mapel, guru: namaGuru, tidakHadir: 0, keterangan: "Berlangsung" };
  }

  // angka utama
  const selesai = jadwal.filter((j) => (selesaiJam.get(j.jamSelesai) ?? "99:99") <= sekarang);
  const terisiSelesai = selesai.filter((j) => j.pertemuan).length;
  const hadir = absenGuru.filter((a) => a.status === "HADIR" && guru.some((g) => g.id === a.penggunaId)).length;
  const guruBerjadwal = new Set(jadwal.map((j) => j.guru.id));
  const belumAbsen = guru.filter((g) => !absen.has(g.id));
  const tidakMasuk = guru.flatMap((g) => {
    const a = absen.get(g.id);
    return a && a.status !== "HADIR" ? [{ nama: tanpaGelar(g.nama), status: LABEL_GURU[a.status], kelas: jadwal.filter((j) => j.guru.id === g.id) }] : [];
  });
  const kelasTanpaPengganti = tidakMasuk.flatMap((t) => t.kelas).filter((j) => !j.pertemuan && (mulaiJam.get(j.jamMulai) ?? "") <= sekarang).length;
  const siswaTidakHadir = await db.absensiSiswa.findMany({
    where: { status: { not: "H" }, pertemuan: { tanggal: keDbDate(tanggal) } }, select: { siswaId: true }, distinct: ["siswaId"],
  });
  const belumDiperiksa = jadwal.filter((j) => j.pertemuan && !j.pertemuan.diperiksa).length;
  const luarArea = absenGuru.filter((a) => a.dalamRadius === false).map((a) => ({
    nama: tanpaGelar(guru.find((g) => g.id === a.penggunaId)?.nama ?? "Guru"), keterangan: a.keterangan,
  }));
  const terlambat = papan.flatMap((k) => k.sel.filter((s) => s.isi?.status === "terlambat")).length;

  return {
    sekarang: tanggal === hariIni ? sekarang : null,
    blok, blokKini, papan,
    angka: {
      guruTotal: guru.length, hadir, belumAbsen: belumAbsen.length, tidakMasuk: tidakMasuk.length,
      jadwalSelesai: selesai.length, terisiSelesai, jadwalTotal: jadwal.length,
      siswaTidakHadir: siswaTidakHadir.length, siswaTotal: kelas.reduce((n, k) => n + k._count.siswa, 0),
      belumDiperiksa,
    },
    tindakan: {
      belumAbsenBerjadwal: belumAbsen.filter((g) => guruBerjadwal.has(g.id)).map((g) => ({
        nama: tanpaGelar(g.nama),
        kelas: jadwal.filter((j) => j.guru.id === g.id).map((j) => `${j.kelas.nama} jam ${j.jamMulai}–${j.jamSelesai}`),
      })),
      luarArea, tidakMasuk: tidakMasuk.map(({ nama, status, kelas }) => ({ nama, panggilan: panggilan(nama), status, jumlahKelas: kelas.length })),
      kelasTanpaPengganti, terlambat, belumDiperiksa,
    },
  };
}
