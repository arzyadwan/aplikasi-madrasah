const GELAR_DEPAN = /^(?:(?:Drs|Dra|Dr|Hj|H|Ustzh|Ustz|Ust|Ir)\.\s*)+/i;

/** Nama sapaan tanpa gelar dan singkatan: "Muh. Yusran" -> "Yusran". */
export function namaPanggilan(nama: string): string {
  const kata = nama.split(",")[0].trim().replace(GELAR_DEPAN, "").split(/\s+/);
  return kata.find(k => !k.endsWith(".")) ?? kata[0];
}
