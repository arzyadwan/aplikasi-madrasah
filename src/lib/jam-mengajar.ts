import { dariDbDate, hariSekolah, rentangTanggal } from "./waktu";

export type AturSemester = {
  ganjilMulai: string | null;
  ganjilSelesai: string | null;
  genapMulai: string | null;
  genapSelesai: string | null;
};

export const ATUR_BAWAAN: AturSemester = {
  ganjilMulai: null,
  ganjilSelesai: null,
  genapMulai: null,
  genapSelesai: null,
};

export type Semester = {
  kode: string;
  nama: string;
  dari: string;
  sampai: string;
};

export type PertemuanJam = {
  guruId: string;
  tanggal: string;
  jamMulai: number;
  jamSelesai: number;
  pengganti: boolean;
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

/**
 * Jam mengajar satu orang. Satu jam pada satu tanggal hanya dihitung sekali walau ia mengisi dua kelas,
 * misalnya saat kelas digabung; jam pelajarannya sendiri didahulukan dari jam pengganti.
 */
export function jamTerhitung(pertemuan: readonly Omit<PertemuanJam, "guruId">[]): { total: number; pengganti: number; ganda: number } {
  const terpakai = new Set<string>();
  const hasil = { total: 0, pengganti: 0, ganda: 0 };
  for (const p of [...pertemuan].sort((a, b) => Number(a.pengganti) - Number(b.pengganti))) {
    for (let jam = p.jamMulai; jam <= p.jamSelesai; jam++) {
      const kunci = `${p.tanggal}|${jam}`;
      if (terpakai.has(kunci)) { hasil.ganda++; continue; }
      terpakai.add(kunci);
      hasil.total++;
      if (p.pengganti) hasil.pengganti++;
    }
  }
  return hasil;
}

/** `masuk` menentukan hari sekolah; isi dengan hariMasuk(libur) supaya hari libur tidak dihitung. */
export function mingguEfektif(dari: string, sampai: string, masuk = hariSekolah): number {
  if (dari > sampai) return 0;
  return Math.floor(rentangTanggal(dari, sampai).filter(masuk).length / 6);
}

export function aturDariPengaturan(p: {
  ganjilMulai: Date | null;
  ganjilSelesai: Date | null;
  genapMulai: Date | null;
  genapSelesai: Date | null;
} | null): AturSemester {
  return {
    ganjilMulai: p?.ganjilMulai ? dariDbDate(p.ganjilMulai) : null,
    ganjilSelesai: p?.ganjilSelesai ? dariDbDate(p.ganjilSelesai) : null,
    genapMulai: p?.genapMulai ? dariDbDate(p.genapMulai) : null,
    genapSelesai: p?.genapSelesai ? dariDbDate(p.genapSelesai) : null,
  };
}
