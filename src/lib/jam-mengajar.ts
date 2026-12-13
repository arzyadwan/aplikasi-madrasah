import { dariDbDate, hariSekolah, rentangTanggal } from "./waktu";

export const KUOTA_JP_PER_MINGGU = 24;

export type AturSemester = {
  ganjilMulai: string | null;
  ganjilSelesai: string | null;
  genapMulai: string | null;
  genapSelesai: string | null;
  kuota: number;
};

export const ATUR_BAWAAN: AturSemester = {
  ganjilMulai: null,
  ganjilSelesai: null,
  genapMulai: null,
  genapSelesai: null,
  kuota: KUOTA_JP_PER_MINGGU,
};

export type Semester = {
  kode: string;
  nama: string;
  dari: string;
  sampai: string;
};

export type JadwalJam = {
  guruId: string;
  jamMulai: number;
  jamSelesai: number;
};

export type PertemuanJam = {
  guruId: string;
  tanggal: string;
  jamMulai: number;
  jamSelesai: number;
  pengganti: boolean;
};

export type GuruJam = {
  id: string;
  nama: string;
};

export type HasilJamMengajar = {
  id: string;
  nama: string;
  jpPerMinggu: number;
  terlaksana: number;
  jpPengganti: number;
  status: "memenuhi" | "kurang";
  jadwalKurang: boolean;
  persen: number | null;
};

function semester(tahun: number, genap: boolean): Semester {
  const tahunAjaran = genap ? `${tahun - 1}/${tahun}` : `${tahun}/${tahun + 1}`;
  return {
    kode: `${genap ? tahun - 1 : tahun}-${genap ? 2 : 1}`,
    nama: `${genap ? "Genap" : "Ganjil"} ${tahunAjaran}`,
    dari: genap ? `${tahun}-01-01` : `${tahun}-07-01`,
    sampai: genap ? `${tahun}-06-30` : `${tahun}-12-31`,
  };
}

function aturLengkap(atur: AturSemester): atur is AturSemester & {
  ganjilMulai: string;
  ganjilSelesai: string;
  genapMulai: string;
  genapSelesai: string;
} {
  return !!atur.ganjilMulai && !!atur.ganjilSelesai && !!atur.genapMulai && !!atur.genapSelesai;
}

function semesterAtur(atur: AturSemester, genap: boolean): Semester {
  const mulai = genap ? atur.genapMulai! : atur.ganjilMulai!;
  // kode memakai tahun awal tahun ajaran (sama dengan bawaan): Genap 2026/2027 = "2026-2"
  const tahunGanjil = Number(atur.ganjilMulai!.slice(0, 4));
  return {
    kode: `${tahunGanjil}-${genap ? 2 : 1}`,
    nama: `${genap ? "Genap" : "Ganjil"} ${tahunGanjil}/${tahunGanjil + 1}`,
    dari: mulai,
    sampai: genap ? atur.genapSelesai! : atur.ganjilSelesai!,
  };
}

export function semesterDari(tgl: string, atur: AturSemester = ATUR_BAWAAN): Semester {
  if (aturLengkap(atur)) {
    if (tgl >= atur.ganjilMulai && tgl < atur.genapMulai) return semesterAtur(atur, false);
    if (tgl >= atur.genapMulai && tgl <= atur.genapSelesai) return semesterAtur(atur, true);
  }
  const tahun = Number(tgl.slice(0, 4));
  const bulan = Number(tgl.slice(5, 7));
  return bulan >= 7 ? semester(tahun, false) : semester(tahun, true);
}

export function semesterDariKode(kode: string, atur: AturSemester = ATUR_BAWAAN): Semester | null {
  if (aturLengkap(atur)) {
    const ganjil = semesterAtur(atur, false);
    const genap = semesterAtur(atur, true);
    if (kode === ganjil.kode) return ganjil;
    if (kode === genap.kode) return genap;
  }
  const cocok = /^(\d{4})-([12])$/.exec(kode);
  if (!cocok) return null;
  return semester(Number(cocok[1]) + (cocok[2] === "2" ? 1 : 0), cocok[2] === "2");
}

export function semesterSebelumnya(s: Semester, atur: AturSemester = ATUR_BAWAAN): Semester {
  const tahun = Number(s.kode.slice(0, 4));
  return semesterDariKode(s.kode.endsWith("-1") ? `${tahun - 1}-2` : `${tahun}-1`, atur)!;
}

export function jpPertemuan(jamMulai: number, jamSelesai: number): number {
  return jamSelesai - jamMulai + 1;
}

export function mingguEfektif(dari: string, sampai: string): number {
  if (dari > sampai) return 0;
  return Math.floor(rentangTanggal(dari, sampai).filter(hariSekolah).length / 6);
}

export function targetSemester(s: Semester, kuota = KUOTA_JP_PER_MINGGU): number {
  return kuota * mingguEfektif(s.dari, s.sampai);
}

export function targetSampaiHariIni(s: Semester, hariIni: string, kuota = KUOTA_JP_PER_MINGGU): number {
  if (hariIni < s.dari) return 0;
  return kuota * mingguEfektif(s.dari, hariIni < s.sampai ? hariIni : s.sampai);
}

export function hitungGuruJamMengajar(
  s: Semester,
  hariIni: string,
  guru: GuruJam,
  jadwal: readonly JadwalJam[],
  pertemuan: readonly PertemuanJam[],
  kuota = KUOTA_JP_PER_MINGGU,
): HasilJamMengajar {
  const batas = hariIni < s.dari ? null : hariIni < s.sampai ? hariIni : s.sampai;
  const milik = jadwal.filter((j) => j.guruId === guru.id);
  const terlaksana = batas
    ? pertemuan.filter((p) => p.guruId === guru.id && p.tanggal >= s.dari && p.tanggal <= batas)
    : [];
  const target = targetSampaiHariIni(s, hariIni, kuota);
  const jp = terlaksana.reduce((n, p) => n + jpPertemuan(p.jamMulai, p.jamSelesai), 0);
  return {
    id: guru.id,
    nama: guru.nama,
    jpPerMinggu: milik.reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0),
    terlaksana: jp,
    jpPengganti: terlaksana.filter((p) => p.pengganti).reduce((n, p) => n + jpPertemuan(p.jamMulai, p.jamSelesai), 0),
    status: jp >= target ? "memenuhi" : "kurang",
    jadwalKurang: milik.reduce((n, j) => n + jpPertemuan(j.jamMulai, j.jamSelesai), 0) < kuota,
    persen: target === 0 ? null : Math.round((jp * 100) / target),
  };
}

export function hitungJamMengajar(
  s: Semester,
  hariIni: string,
  guru: readonly GuruJam[],
  jadwal: readonly JadwalJam[],
  pertemuan: readonly PertemuanJam[],
  kuota = KUOTA_JP_PER_MINGGU,
) {
  const daftar = guru.map((g) => hitungGuruJamMengajar(s, hariIni, g, jadwal, pertemuan, kuota));
  return {
    daftar: daftar.sort((a, b) => (a.persen ?? 0) - (b.persen ?? 0) || a.nama.localeCompare(b.nama)),
    targetSemester: targetSemester(s, kuota),
    targetSampaiHariIni: targetSampaiHariIni(s, hariIni, kuota),
    mingguEfektif: mingguEfektif(s.dari, s.sampai),
    ringkasan: {
      memenuhi: daftar.filter((g) => g.status === "memenuhi").length,
      kurang: daftar.filter((g) => g.status === "kurang").length,
      rataRataPersen: daftar.length
        ? Math.round(daftar.reduce((n, g) => n + (g.persen ?? 0), 0) / daftar.length)
        : 0,
    },
  };
}

export function aturDariPengaturan(p: {
  ganjilMulai: Date | null;
  ganjilSelesai: Date | null;
  genapMulai: Date | null;
  genapSelesai: Date | null;
  kuotaJpPerMinggu: number;
} | null): AturSemester {
  return {
    ganjilMulai: p?.ganjilMulai ? dariDbDate(p.ganjilMulai) : null,
    ganjilSelesai: p?.ganjilSelesai ? dariDbDate(p.ganjilSelesai) : null,
    genapMulai: p?.genapMulai ? dariDbDate(p.genapMulai) : null,
    genapSelesai: p?.genapSelesai ? dariDbDate(p.genapSelesai) : null,
    kuota: p?.kuotaJpPerMinggu ?? KUOTA_JP_PER_MINGGU,
  };
}
