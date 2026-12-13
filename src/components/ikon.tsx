/** Ikon garis satu set (18px, garis 1.6) untuk navigasi dan penanda. */
const PATH = {
  beranda: "M4 11l8-7 8 7v9H4z",
  pantauan: "M5 19V9M12 19V5M19 19v-6",
  jurnal: "M7 4h10v16H7zM10 9h4M10 13h4",
  guru: "M12 11.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5 20c1-4 4-6 7-6s6 2 7 6",
  pengguna: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c.8-3 3-5 6-5s5.2 2 6 5M16 5a3 3 0 010 6M18 14c1.6.6 2.6 2.2 3 5",
  siswa: "M4 9l8-4 8 4-8 4zM8 11v4c2 2 6 2 8 0v-4",
  kelas: "M4 7a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 10h16",
  mapel: "M6 4h9l3 3v13H6zM9 11h6M9 15h4",
  jadwal: "M4 7a2 2 0 012-2h12a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2zM8 3v4M16 3v4M4 10h16",
  laporan: "M12 4v11M7 10l5 5 5-5M5 20h14",
  pengaturan: "M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  absen: "M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  riwayat: "M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z",
  akun: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1.2-4 4.4-6 8-6s6.8 2 8 6",
  keluar: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  peringatan: "M12 20a8 8 0 100-16 8 8 0 000 16zM12 8v5M12 16h.01",
  daftar: "M7 7h10M7 12h10M7 17h6",
  centang: "M5 12l4 4 10-10",
  jam: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5h4",
  tambah: "M12 5v14M5 12h14",
  tutup: "M6 6l12 12M18 6L6 18",
  unggah: "M12 16V5M7 10l5-5 5 5M5 20h14",
  kunci: "M15 7a4 4 0 11-3.9 4.9L4 19v-3h3v-3h3l1.1-1.1A4 4 0 0115 7z",
  kamera: "M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z",
  perisai: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  tas: "M4 8h16v11H4zM9 8V5h6v3",
  hati: "M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z",
  dokumen: "M7 3h7l4 4v14H7zM14 3v4h4",
  kanan: "M9 6l6 6-6 6",
} as const;

export type NamaIkon = keyof typeof PATH;

export function Ikon({ nama, className = "h-[18px] w-[18px]" }: { nama: NamaIkon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATH[nama]} />
    </svg>
  );
}
