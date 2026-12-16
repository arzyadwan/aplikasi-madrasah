import "server-only";
import ExcelJS from "exceljs";
import { db } from "./db";
import { NAMA_BULAN, dariDbDate, formatTanggal, hariSekolah, keDbDate, nomorHari, rentangTanggal, tanggalLokal } from "./waktu";
import { NAMA_APLIKASI } from "./merek";
import { W, lembar, warnaiKode, type Induk, type Kolom } from "./excel-gaya";
import { singkatMapel } from "./mapel-pengganti";

async function bukuBaru(judul: string, dari: string, sampai: string) {
  const p = await db.pengaturan.findUnique({ where: { id: 1 } });
  const wb = new ExcelJS.Workbook();
  wb.creator = NAMA_APLIKASI;
  wb.created = new Date();
  const kop = [p?.namaMadrasah ?? "Madrasah", judul, `Periode: ${formatTanggal(dari, false)} s.d. ${formatTanggal(sampai, false)}`];
  return { wb, kop };
}

const PERSEN = "0%";
const jumlah = <T,>(daftar: T[], f: (x: T) => number) => daftar.reduce((n, x) => n + f(x), 0);

/** Satu lembar per bulan dengan satu kolom per hari sekolah: baris bulan, nama hari, lalu tanggal. Garis tegak menandai pergantian pekan. */
async function lembarHarian(wb: ExcelJS.Workbook, kop: string[], judulNama: string, semuaTanggal: string[], isiBaris: { nama: string; kode: string[] }[], catatan: string) {
  const bulan = [...new Set(semuaTanggal.map((t) => t.slice(0, 7)))];
  for (const b of bulan.length ? bulan : [""]) {
    const tanggal = semuaTanggal.filter((t) => t.startsWith(b));
    const mulai = semuaTanggal.indexOf(tanggal[0]);
    const namaBulan = NAMA_BULAN[Number(b.slice(5)) - 1];
    const hari = tanggal.map((t, i): Induk => ({ judul: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][new Date(`${t}T00:00:00Z`).getUTCDay()], dari: i + 3, sampai: i + 3 }));
    const kolom: Kolom[] = [
      { judul: "No", lebar: 6, redup: true },
      { judul: judulNama, lebar: Math.max(40, 70 - tanggal.length * 5), rata: "left", pemisah: true },
      ...tanggal.map((t, i): Kolom => ({ judul: String(Number(t.slice(8))), lebar: 5, pemisah: i + 1 < tanggal.length && Date.parse(tanggal[i + 1]) - Date.parse(t) > 86400000 })),
    ];
    const l = await lembar(wb, { nama: bulan.length > 1 ? `Harian ${namaBulan.slice(0, 3)} ${b.slice(0, 4)}` : "Harian", kop, kolom, arah: "landscape", satuHalaman: isiBaris.length <= 36,
      // Nama bulan lengkap tidak muat di atas satu atau dua kolom
      induk: tanggal.length ? [[{ judul: tanggal.length > 3 ? `${namaBulan} ${b.slice(0, 4)}` : namaBulan.slice(0, 3), dari: 3, sampai: tanggal.length + 2 }], hari] : [] });
    isiBaris.forEach((b, i) => l.baris([i + 1, b.nama, ...b.kode.slice(mulai, mulai + tanggal.length)]));
    warnaiKode(l.ws, l.awal, 3, tanggal.length + 2);
    l.catatan([catatan]);
  }
}

/** Rekap kehadiran siswa satu kelas (dihitung per jam pelajaran) */
export async function laporanSiswa(kelasId: string, dari: string, sampai: string) {
  const kelas = await db.kelas.findUniqueOrThrow({ where: { id: kelasId }, include: { waliKelas: { select: { nama: true } } } });
  const siswa = await db.siswa.findMany({ where: { kelasId, aktif: true }, orderBy: { nama: "asc" } });
  const absensi = await db.absensiSiswa.findMany({
    where: { siswa: { kelasId }, pertemuan: { tanggal: { gte: keDbDate(dari), lte: keDbDate(sampai) } } },
    select: { siswaId: true, status: true, pertemuan: { select: { tanggal: true } } },
  });

  const { wb, kop } = await bukuBaru(`Rekap Kehadiran Siswa Kelas ${kelas.nama}`, dari, sampai);
  kop.push(`Wali kelas: ${kelas.waliKelas?.nama ?? "-"}`);

  const rekap = siswa.map((s) => {
    const r = { H: 0, S: 0, I: 0, A: 0 };
    absensi.filter((a) => a.siswaId === s.id).forEach((a) => r[a.status]++);
    return { ...r, s, total: r.H + r.S + r.I + r.A };
  });
  const l = await lembar(wb, {
    nama: "Rekap", kop, arah: "portrait", satuHalaman: siswa.length <= 45, induk: [[{ judul: "Jumlah jam pelajaran", dari: 4, sampai: 8 }]],
    kolom: [
      { judul: "No", lebar: 6, redup: true }, { judul: "NIS", lebar: 14, redup: true }, { judul: "Nama siswa", lebar: 36, rata: "left", pemisah: true },
      { judul: "Hadir", lebar: 9 }, { judul: "Sakit", lebar: 9 }, { judul: "Izin", lebar: 9 }, { judul: "Alpa", lebar: 9 }, { judul: "Total", lebar: 10, tebal: true, pemisah: true },
      { judul: "% Hadir", lebar: 14, format: PERSEN, tebal: true },
    ],
  });
  rekap.forEach((r, i) => l.baris([i + 1, r.s.nis ?? "", r.s.nama, r.H, r.S, r.I, r.A, r.total, r.total ? r.H / r.total : null]));
  l.pudarkanNol(4, 8);
  l.sorot(7, W.merah);
  l.batang(9);
  if (rekap.length) {
    const t = { H: jumlah(rekap, (r) => r.H), S: jumlah(rekap, (r) => r.S), I: jumlah(rekap, (r) => r.I), A: jumlah(rekap, (r) => r.A), total: jumlah(rekap, (r) => r.total) };
    l.total({ 4: t.H, 5: t.S, 6: t.I, 7: t.A, 8: t.total }, { kolom: 9, rumus: (b) => `D${b}/H${b}`, hasil: t.total ? t.H / t.total : null });
  }
  l.catatan(["Angka adalah jumlah jam pelajaran. Satu hari bisa terdiri dari beberapa jam pelajaran."]);

  // Lembar harian: satu kode per hari (A bila ada alpa, lalu S, I, H)
  const tanggal = rentangTanggal(dari, sampai).filter(hariSekolah);
  await lembarHarian(wb, kop, "Nama siswa", tanggal, siswa.map((s) => ({
    nama: s.nama,
    kode: tanggal.map((t) => {
      const st = new Set(absensi.filter((a) => a.siswaId === s.id && dariDbDate(a.pertemuan.tanggal) === t).map((a) => a.status));
      return st.has("A") ? "A" : st.has("S") ? "S" : st.has("I") ? "I" : st.has("H") ? "H" : "";
    }),
  })), "H = hadir, S = sakit, I = izin, A = alpa. Bila dalam sehari ada beberapa status, yang ditampilkan berurutan: alpa, sakit, izin, hadir.");
  return { wb, nama: `rekap-siswa-${kelas.nama.replace(/\s+/g, "")}-${dari}_${sampai}.xlsx` };
}

const PERAN = { KEPALA: "Kepala", GURU: "Guru", ADMIN: "Operator" } as const;

/** Rekap kehadiran semua pemegang akun (kepala, guru, operator) dan keterisian jurnal */
export async function laporanGuru(dari: string, sampai: string) {
  const batas = sampai > tanggalLokal() ? tanggalLokal() : sampai;
  const tanggal = rentangTanggal(dari, batas).filter(hariSekolah);
  const [guru, absen, jadwal, pertemuan] = await Promise.all([
    db.pengguna.findMany({ where: { aktif: true }, orderBy: { nama: "asc" } }),
    db.absensiGuru.findMany({ where: { tanggal: { gte: keDbDate(dari), lte: keDbDate(sampai) } } }),
    db.jadwal.findMany({ select: { guruId: true, hari: true } }),
    db.pertemuan.groupBy({ by: ["guruId"], where: { tanggal: { gte: keDbDate(dari), lte: keDbDate(sampai) } }, _count: true }),
  ]);
  const jurnal = new Map(pertemuan.map((p) => [p.guruId, p._count]));

  const { wb, kop } = await bukuBaru("Rekap Kehadiran Pegawai", dari, sampai);
  const rekap = guru.map((g) => {
    const a = absen.filter((x) => x.penggunaId === g.id);
    const c = (s: string) => a.filter((x) => x.status === s).length;
    const tercatat = new Set(a.map((x) => dariDbDate(x.tanggal)));
    return {
      nama: g.nama,
      peran: PERAN[g.peran],
      // Urutan sama dengan kolom 4 sampai 12
      angka: [c("HADIR"), c("IZIN"), c("SAKIT"), c("DINAS"), c("CUTI"), tanggal.filter((t) => !tercatat.has(t)).length, a.filter((x) => x.dalamRadius === false).length,
        jurnal.get(g.id) ?? 0, tanggal.reduce((n, t) => n + jadwal.filter((j) => j.guruId === g.id && j.hari === nomorHari(t)).length, 0)],
    };
  });
  const persen = (diisi: number, terjadwal: number) => (terjadwal ? Math.min(1, diisi / terjadwal) : null);
  const l = await lembar(wb, {
    nama: "Rekap", kop, arah: "portrait", satuHalaman: guru.length <= 50, induk: [[{ judul: "Kehadiran (hari)", dari: 4, sampai: 10 }, { judul: "Jurnal mengajar", dari: 11, sampai: 13 }]],
    kolom: [
      { judul: "No", lebar: 6, redup: true }, { judul: "Nama", lebar: 40, rata: "left" }, { judul: "Peran", lebar: 12, rata: "left", redup: true, pemisah: true },
      { judul: "Hadir", lebar: 8.5 }, { judul: "Izin", lebar: 8.5 }, { judul: "Sakit", lebar: 8.5 }, { judul: "Dinas", lebar: 8.5 }, { judul: "Cuti", lebar: 8.5 }, { judul: "Tidak absen", lebar: 9 }, { judul: "Di luar area", lebar: 9, pemisah: true },
      { judul: "Diisi", lebar: 9 }, { judul: "Jadwal", lebar: 9 }, { judul: "% Jurnal", lebar: 14, format: PERSEN, tebal: true },
    ],
  });
  rekap.forEach((r, i) => l.baris([i + 1, r.nama, r.peran, ...r.angka, persen(r.angka[7], r.angka[8])]));
  l.pudarkanNol(4, 12);
  l.sorot(9, W.merah);
  l.sorot(10, W.jingga);
  l.batang(13);
  if (rekap.length) {
    const t = rekap[0].angka.map((_, i) => jumlah(rekap, (r) => r.angka[i]));
    l.total(Object.fromEntries(t.map((n, i) => [i + 4, n])), { kolom: 13, rumus: (b) => `MIN(1,K${b}/L${b})`, hasil: persen(t[7], t[8]) });
  }
  l.catatan([
    `Hari sekolah dihitung Sabtu sampai Kamis (Jumat libur), sampai ${formatTanggal(batas, false)}.`,
    "Jurnal diisi termasuk saat menjadi guru pengganti. Di luar area = absen dari luar lokasi madrasah.",
    "Memuat pegawai yang punya akun aplikasi. Pegawai tanpa akun ada di rekap bulanan, menu Honor & jam mengajar.",
  ]);

  const kode: Record<string, string> = { HADIR: "H", IZIN: "I", SAKIT: "S", DINAS: "D", CUTI: "C" };
  await lembarHarian(wb, kop, "Nama", tanggal, guru.map((g) => ({
    nama: g.nama,
    kode: tanggal.map((t) => {
      const a = absen.find((x) => x.penggunaId === g.id && dariDbDate(x.tanggal) === t);
      return a ? kode[a.status] : "-";
    }),
  })), "H = hadir, I = izin, S = sakit, D = dinas luar, C = cuti, - = tidak absen");
  return { wb, nama: `kehadiran-pegawai-${dari}_${sampai}.xlsx` };
}

/** Daftar jurnal mengajar */
export async function laporanJurnal(dari: string, sampai: string, kelasId?: string) {
  const daftar = await db.pertemuan.findMany({
    where: { tanggal: { gte: keDbDate(dari), lte: keDbDate(sampai) }, ...(kelasId ? { kelasId } : {}) },
    include: {
      kelas: { select: { nama: true } }, mapel: { select: { nama: true } }, guru: { select: { nama: true } },
      jadwal: { select: { mapelId: true, mapel: { select: { nama: true } }, guru: { select: { nama: true } } } },
      absensi: { select: { status: true } }, diperiksaOleh: { select: { nama: true } },
    },
    orderBy: [{ tanggal: "asc" }, { jamMulai: "asc" }, { kelas: { tingkat: "asc" } }, { kelas: { nama: "asc" } }],
  });
  const { wb, kop } = await bukuBaru("Jurnal Mengajar", dari, sampai);
  const l = await lembar(wb, {
    nama: "Jurnal", kop, arah: "landscape", induk: [[{ judul: "Kehadiran siswa", dari: 9, sampai: 12 }, { judul: "Pemeriksaan", dari: 13, sampai: 14 }]],
    kolom: [
      { judul: "Tanggal", lebar: 17, format: "[$-421]ddd, d mmm yyyy" }, { judul: "Jam", lebar: 7 }, { judul: "Kelas", lebar: 9, tebal: true, pemisah: true },
      { judul: "Mata pelajaran", lebar: 24, rata: "left" }, { judul: "Guru", lebar: 28, rata: "left", pemisah: true },
      { judul: "Materi", lebar: 40, rata: "left" }, { judul: "KD / tujuan", lebar: 22, rata: "left" }, { judul: "Catatan", lebar: 26, rata: "left", pemisah: true },
      { judul: "H", lebar: 5.5 }, { judul: "S", lebar: 5.5 }, { judul: "I", lebar: 5.5 }, { judul: "A", lebar: 5.5, pemisah: true },
      { judul: "Diperiksa", lebar: 25, rata: "left", redup: true }, { judul: "Catatan kepala", lebar: 26, rata: "left" },
    ],
  });
  daftar.forEach((p, i) => {
    const r = { H: 0, S: 0, I: 0, A: 0 };
    p.absensi.forEach((a) => r[a.status]++);
    const row = l.baris([
      p.tanggal, p.jamMulai === p.jamSelesai ? String(p.jamMulai) : `${p.jamMulai}-${p.jamSelesai}`, p.kelas.nama, p.mapel.nama,
      p.guru.nama + (p.pengganti && p.jadwal ? ` (pengganti ${p.jadwal.guru.nama}${p.jadwal.mapelId === p.mapelId ? "" : `, ${singkatMapel(p.jadwal.mapel.nama)}`})` : ""),
      p.materi, p.kd ?? "", p.catatan ?? "", r.H, r.S, r.I, r.A,
      p.diperiksaPada ? `Ya${p.diperiksaOleh ? ` (${p.diperiksaOleh.nama})` : ""}` : "Belum", p.catatanKepala ?? "",
    ]);
    // Garis lebih tegas di awal hari baru
    if (i > 0 && +daftar[i - 1].tanggal !== +p.tanggal) row.eachCell({ includeEmpty: true }, (c) => { c.border = { ...c.border, top: { style: "medium", color: { argb: W.pemisah } } }; });
  });
  l.pudarkanNol(9, 12);
  l.sorot(12, W.merah);
  if (daftar.length) l.ws.autoFilter = { from: { row: l.awal - 1, column: 1 }, to: { row: l.ws.rowCount, column: 14 } };
  l.catatan(daftar.length ? ["H = hadir, S = sakit, I = izin, A = alpa (jumlah siswa)", "Mata pelajaran = yang diajarkan. Bila diisi pengganti, guru dan mapel semula ada di dalam kurung."] : ["Belum ada jurnal pada periode ini."]);
  return { wb, nama: `jurnal-${dari}_${sampai}.xlsx` };
}
