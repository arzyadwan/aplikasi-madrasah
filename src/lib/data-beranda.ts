import "server-only";
import { db } from "./db";
import { liburTanggal } from "./data-libur";
import { semuaJadwalTanggal } from "./data-guru";
import { penunjukanTanggal } from "./data-pengganti";
import { absensiSiswaTanggal, rekapPerKelas } from "./data-pantauan";
import { teksJam } from "./calon-pengganti";
import { daftarIstirahat, istirahatDiTengah, type Istirahat } from "./jam-pelajaran";
import { singkatMapel } from "./mapel-pengganti";
import { jamAcuan, keDbDate, tanggalLokal } from "./waktu";

export type StatusSel = "terisi" | "pengganti" | "berlangsung" | "belum-absen" | "tanpa-guru" | "ditunjuk" | "terlambat" | "nanti";
export type Sel = { status: StatusSel; mapel: string; guru: string; tidakHadir: number; keterangan?: string;
  /** Jadwal yang masih bisa dipilihkan pengganti */
  ganti?: string };
/** Satu sel papan: mapel yang menempati jam pelajaran jamMulai..jamSelesai, atau kosong. */
export type SelPapan = { jamMulai: number; jamSelesai: number; isi: Sel | null };
export type Blok = { jamMulai: number; jamSelesai: number; mulai: string; selesai: string; kini: boolean };
export type IstirahatPapan = Istirahat & { kini: boolean };

const LABEL_GURU = { IZIN: "izin", SAKIT: "sakit", DINAS: "dinas luar", CUTI: "cuti" } as const;

/** Nama tanpa gelar di belakang koma, mis. "Sitti Rahmawati, S.Pd." -> "Sitti Rahmawati" */
export const tanpaGelar = (nama: string) => nama.split(",")[0].trim();

const GELAR_DEPAN = /^(?:(?:Drs|Dra|Dr|Hj|H|Ustzh|Ustz|Ust|Ir)\.\s*)+/i;
const AWALAN = new Set(["andi", "wa", "ode", "la", "laode", "muh.", "moh.", "m.", "muhammad", "ahmad"]);
/** Nama panggilan singkat: "Ust. Muhammad Ridwan, S.Q." -> "Ridwan", "Muh. Yusran" -> "Yusran", "Wa Ode Siti Marlina" -> "Siti". */
export function panggilan(nama: string): string {
  const kata = tanpaGelar(nama).replace(GELAR_DEPAN, "").split(/\s+/).filter(Boolean);
  return kata.find((k, i) => !AWALAN.has(k.toLowerCase()) || i === kata.length - 1) ?? kata[0] ?? nama;
}

/** Satu hari untuk Beranda operator dan kepala: angka utama, hal yang perlu ditindaklanjuti, papan jadwal, dan kehadiran siswa per kelas. */
export async function berandaHarian(tanggal: string) {
  const [jadwal, jam, pegawai, absenGuru, kelas, absensiSiswa, jurnal, libur, penunjukan] = await Promise.all([
    semuaJadwalTanggal(tanggal),
    db.jamPelajaran.findMany({ orderBy: { jamKe: "asc" } }),
    db.pengguna.findMany({ where: { aktif: true }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    db.absensiGuru.findMany({ where: { tanggal: keDbDate(tanggal) }, select: { penggunaId: true, status: true, dalamRadius: true, keterangan: true } }),
    db.kelas.findMany({ select: { id: true, nama: true, _count: { select: { siswa: { where: { aktif: true } } } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }),
    absensiSiswaTanggal(tanggal),
    db.pertemuan.aggregate({ where: { tanggal: keDbDate(tanggal) }, _count: { _all: true, diperiksaPada: true } }),
    liburTanggal(tanggal),
    penunjukanTanggal(tanggal),
  ]);

  const hariIni = tanggalLokal();
  const sekarang = jamAcuan(tanggal);
  const mulaiJam = new Map(jam.map((j) => [j.jamKe, j.mulai]));
  const selesaiJam = new Map(jam.map((j) => [j.jamKe, j.selesai]));
  const absen = new Map(absenGuru.map((a) => [a.penggunaId, a]));
  /** Alasan guru tidak masuk, atau null bila hadir maupun belum absen */
  const tidakMasuk = (id: string) => { const a = absen.get(id); return a && a.status !== "HADIR" ? LABEL_GURU[a.status] : null; };
  // Penunjukan hanya berlaku selama guru aslinya memang tidak masuk dan penggantinya sendiri tidak ikut berhalangan
  const ditunjuk = new Map(jadwal.flatMap((j) => {
    const g = penunjukan.get(j.id);
    return g && !j.pertemuan && tidakMasuk(j.guru.id) && !tidakMasuk(g.id) ? [[j.id, g] as const] : [];
  }));

  // Kolom papan = tiap jam pelajaran dari jam pertama s.d. jam terakhir yang terjadwal hari ini.
  // Mapel yang memakai beberapa jam pelajaran menempati beberapa kolom sekaligus.
  const jamAwal = Math.min(...jadwal.map((j) => j.jamMulai)), jamAkhir = Math.max(...jadwal.map((j) => j.jamSelesai));
  const blok: Blok[] = jam.filter((j) => j.jamKe >= jamAwal && j.jamKe <= jamAkhir)
    .map((j) => ({ jamMulai: j.jamKe, jamSelesai: j.jamKe, mulai: j.mulai, selesai: j.selesai, kini: j.mulai <= sekarang && sekarang < j.selesai }));
  const blokKini = blok.find((b) => b.kini) ?? null;
  const istirahat: IstirahatPapan[] = daftarIstirahat(jam).filter((r) => jamAwal <= r.setelah && r.setelah < jamAkhir)
    .map((r) => ({ ...r, kini: r.mulai <= sekarang && sekarang < r.selesai }));
  const istirahatKini = istirahat.find((r) => r.kini) ?? null;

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
          const alasan = a && a.status !== "HADIR" ? `, ${LABEL_GURU[a.status]}` : "";
          const ganti = j.pertemuan.mapel.id === j.mapel.id ? "" : `, ${singkatMapel(mapel)}`;
          return { status: "pengganti", mapel: j.pertemuan.mapel.nama, guru: tanpaGelar(j.pertemuan.namaGuru), tidakHadir, keterangan: `Ganti ${panggilan(j.guru.nama)}${ganti}${alasan}` };
        }
        return { status: "terisi", mapel, guru: namaGuru, tidakHadir };
      }
      const a = absen.get(j.guru.id);
      const sudahMulai = b.mulai <= sekarang, sudahSelesai = b.selesai <= sekarang;
      const pengganti = ditunjuk.get(j.id), ganti = sudahSelesai ? undefined : j.id;
      if (pengganti) return { status: sudahSelesai ? "terlambat" : "ditunjuk", mapel, guru: namaGuru, tidakHadir: 0, ganti, keterangan: `Diganti ${panggilan(pengganti.nama)}, belum diisi` };
      if (a && a.status !== "HADIR") return { status: "tanpa-guru", mapel, guru: namaGuru, tidakHadir: 0, ganti, keterangan: `Guru ${LABEL_GURU[a.status]}, ${sudahSelesai ? "tidak ada" : "belum ada"} pengganti` };
      if (!sudahMulai) return { status: "nanti", mapel, guru: namaGuru, tidakHadir: 0 };
      if (sudahSelesai) return { status: "terlambat", mapel, guru: namaGuru, tidakHadir: 0, keterangan: "Jurnal belum diisi" };
      if (!a) return { status: "belum-absen", mapel, guru: namaGuru, tidakHadir: 0, keterangan: "Guru belum absen" };
      const jeda = istirahatDiTengah(istirahat, j.jamMulai, j.jamSelesai).find((r) => r.kini);
      return { status: "berlangsung", mapel, guru: namaGuru, tidakHadir: 0, keterangan: jeda ? `Istirahat, lanjut ${jeda.selesai.replace(":", ".")}` : "Sedang belajar" };
  }

  const mulaiPel = (j: (typeof jadwal)[number]) => mulaiJam.get(j.jamMulai) ?? "99:99";
  const jadwalGuru = (id: string) => jadwal.filter((j) => j.guru.id === id);
  const ringkas = (j: (typeof jadwal)[number]) => ({
    id: j.id, kelas: j.kelas.nama, mapel: j.mapel.nama, guru: tanpaGelar(j.guru.nama),
    jam: teksJam(j.jamMulai, j.jamSelesai),
  });

  const selesai = jadwal.filter((j) => (selesaiJam.get(j.jamSelesai) ?? "99:99") <= sekarang);
  const aktif = new Set(pegawai.map((g) => g.id));
  const absenAktif = absenGuru.filter((a) => aktif.has(a.penggunaId));
  const hadir = absenAktif.filter((a) => a.status === "HADIR").length;

  // Kelas yang ditinggal guru izin/sakit/dinas/cuti ditampilkan sejak pagi, sebelum jamnya tiba
  const tanpaPengganti = jadwal.flatMap((j) => {
    const alasan = tidakMasuk(j.guru.id);
    return !j.pertemuan && alasan && !ditunjuk.has(j.id) ? [{ ...ringkas(j), alasan, lewat: selesai.includes(j) }] : [];
  });
  const idTanpaPengganti = new Set(tanpaPengganti.map((j) => j.id));
  // Saat libur absen tidak wajib, termasuk bagi guru yang jurnalnya terlanjur diisi
  const belumAbsen = libur ? [] : pegawai.filter((g) => !absen.has(g.id) && jadwalGuru(g.id).some((j) => mulaiPel(j) <= sekarang));

  const perKelas = rekapPerKelas(kelas, jadwal, absensiSiswa);
  // Tiap siswa dihitung sekali; bila statusnya berbeda antar jam, dipakai yang paling berat
  const statusSiswa = new Map<string, "S" | "I" | "A">();
  for (const a of absensiSiswa) {
    if (a.status === "H") continue;
    const lama = statusSiswa.get(a.siswa.id);
    if (!lama || "SIA".indexOf(a.status) > "SIA".indexOf(lama)) statusSiswa.set(a.siswa.id, a.status);
  }
  const jumlahStatus = (s: string) => [...statusSiswa.values()].filter((x) => x === s).length;

  return {
    sekarang: tanggal === hariIni ? sekarang : null,
    blok, blokKini, istirahat, istirahatKini, papan, perKelas,
    angka: {
      pegawai: pegawai.length, hadir, tidakMasuk: absenAktif.length - hadir, belumAbsen: pegawai.length - absenAktif.length,
      jadwalSelesai: selesai.length, terisiSelesai: selesai.filter((j) => j.pertemuan).length, jadwalTotal: jadwal.length,
      siswaTidakHadir: statusSiswa.size, sakit: jumlahStatus("S"), izin: jumlahStatus("I"), alpa: jumlahStatus("A"),
      siswaTotal: kelas.reduce((n, k) => n + k._count.siswa, 0),
      jurnal: jurnal._count._all, belumDiperiksa: jurnal._count._all - jurnal._count.diperiksaPada,
    },
    tindakan: {
      tanpaPengganti,
      ditunjuk: jadwal.flatMap((j) => { const g = ditunjuk.get(j.id); return g && !selesai.includes(j) ? [{ ...ringkas(j), pengganti: tanpaGelar(g.nama) }] : []; }),
      // Jamnya dihitung untuk pengganti, jadi TU perlu tahu bila guru aslinya sebenarnya ada
      gantiSaatHadir: jadwal.flatMap((j) => j.pertemuan?.pengganti && absen.get(j.guru.id)?.status === "HADIR" ? [{ ...ringkas(j), pengganti: tanpaGelar(j.pertemuan.namaGuru) }] : []),
      belumAbsen: belumAbsen.map((g) => ({ id: g.id, nama: tanpaGelar(g.nama), mulai: jadwalGuru(g.id).map(mulaiPel).sort()[0] })),
      belumJurnal: selesai.filter((j) => !j.pertemuan && !idTanpaPengganti.has(j.id)).map((j) => { const g = ditunjuk.get(j.id); return { ...ringkas(j), ...(g && { guru: tanpaGelar(g.nama) }) }; }),
      luarArea: absenAktif.filter((a) => a.dalamRadius === false).map((a) => ({
        id: a.penggunaId, nama: tanpaGelar(pegawai.find((g) => g.id === a.penggunaId)!.nama), keterangan: a.keterangan,
      })),
    },
  };
}
