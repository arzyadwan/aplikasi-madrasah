const GELAR_DEPAN = /^(?:(?:Drs|Dra|Dr|Hj|H|Ustzh|Ustz|Ust|Ir)\.\s*)+/i;

/** Inisial dua huruf tanpa gelar: "Dra. Hj. Sitti Aminah" -> "SA". */
export function inisialNama(nama: string): string {
  const kata = nama.split(",")[0].trim().replace(GELAR_DEPAN, "").split(/\s+/).filter(Boolean);
  return kata.slice(0, 2).map(k => k[0]).join("").toUpperCase();
}

/** Nama lengkap tanpa gelar: "Drs. H. Abdul Gafur, M.Pd." -> "Abdul Gafur". */
export function tanpaGelar(nama: string): string {
  return nama.split(",")[0].trim().replace(GELAR_DEPAN, "");
}

/** Nama sapaan tanpa gelar dan singkatan: "Muh. Yusran" -> "Yusran". */
export function namaPanggilan(nama: string): string {
  const kata = nama.split(",")[0].trim().replace(GELAR_DEPAN, "").split(/\s+/);
  return kata.find(k => !k.endsWith(".")) ?? kata[0];
}

/** Nama mapel ringkas untuk ruang sempit: "Bahasa Indonesia" -> "B. Indonesia". */
export function singkatMapel(nama: string): string {
  return nama.replace(/^Bahasa /, "B. ").replace(/^Pendidikan Agama Islam$/, "PAI")
    .replace(/^Pendidikan Jasmani.*$/, "PJOK").replace(/^Ilmu Pengetahuan Alam$/, "IPA").replace(/^Ilmu Pengetahuan Sosial$/, "IPS");
}

// Urutan penting: "Baca Tulis Al-Qur'an" dan "Tahfidz Al-Qur'an" harus dicek sebelum "Al-Qur'an Hadis"
const KODE_MAPEL: [RegExp, string, string?][] = [
  [/baca tulis/i, "Btq", "BTQ"], [/tahfi/i, "Thf", "Tahfidz"], [/hadi[st]/i, "Qh", "Q.Hadis"], [/akidah|aqidah|akhlak/i, "Aa", "Akidah"],
  [/fi[kq]ih/i, "Fkh", "Fikih"], [/kebudayaan islam/i, "Ski", "SKI"], [/bahasa arab/i, "Arb", "B.Arab"], [/pancasila/i, "Pkn", "PPKn"],
  [/bahasa indonesia/i, "Bin", "B.Ind"], [/matematika/i, "Mtk", "MTK"], [/pengetahuan alam|^ipa$/i, "Ipa", "IPA"], [/pengetahuan sosial|^ips$/i, "Ips", "IPS"],
  [/bahasa inggris/i, "Big", "B.Ing"], [/jasmani|pjok/i, "Pjk", "PJOK"], [/informatika/i, "Tik", "TIK"], [/seni/i, "Sbk", "Seni"],
  [/prakarya/i, "Pra", "Prakarya"], [/muatan lokal/i, "Mlk", "Mulok"], [/konseling/i, "BK"],
];

/** Kode mapel untuk kotak papan: tiga huruf untuk satu jam, sedikit lebih panjang untuk kotak lebar. */
export function kodeMapel(nama: string, lebar: boolean): string {
  const cocok = KODE_MAPEL.find(([pola]) => pola.test(nama));
  return cocok ? (lebar && cocok[2]) || cocok[1] : nama.slice(0, lebar ? 6 : 3);
}
