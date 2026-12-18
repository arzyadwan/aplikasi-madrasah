"use client";

/**
 * Antrean offline: data yang gagal terkirim karena tidak ada internet disimpan di HP
 * (localStorage) dan dikirim otomatis saat internet kembali. Setiap data membawa
 * idKlien sehingga aman dikirim ulang tanpa menjadi dobel.
 */

export type ItemAntrean = {
  id: string;
  url: string;
  body: unknown;
  label: string;
  dibuat: string;
  /** Diisi bila server menolak data (bukan karena offline) */
  galat?: string;
};

const KUNCI_LAMA = "antrean_madrasah_v1";
export const EVENT_ANTREAN = "antrean-berubah";

export function bacaAntreanMentah(penggunaId: string): string {
  try {
    return localStorage.getItem(`antrean_madrasah_v2:${penggunaId}`) ?? "[]";
  } catch {
    return "[]";
  }
}

export function uraikanAntrean(raw: string): ItemAntrean[] {
  try {
    const hasil = JSON.parse(raw);
    return Array.isArray(hasil) ? hasil : [];
  } catch { return []; }
}

export function bacaAntrean(penggunaId: string): ItemAntrean[] {
  return uraikanAntrean(bacaAntreanMentah(penggunaId));
}

export function adaAntreanLama(): boolean {
  try { return uraikanAntrean(localStorage.getItem(KUNCI_LAMA) ?? "[]").length > 0; }
  catch { return false; }
}

function simpan(penggunaId: string, list: ItemAntrean[]) {
  try {
    localStorage.setItem(`antrean_madrasah_v2:${penggunaId}`, JSON.stringify(list));
  } catch {
    throw new Error("Memori HP penuh. Kirim data yang tertunda dulu.");
  }
  window.dispatchEvent(new Event(EVENT_ANTREAN));
}

export function hapusDariAntrean(penggunaId: string, id: string) {
  simpan(penggunaId, bacaAntrean(penggunaId).filter((x) => x.id !== id));
}

export function idBaru(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export type HasilKirim =
  | { status: "terkirim"; data: Record<string, unknown> }
  | { status: "diantre" }
  | { status: "ditolak"; pesan: string };

async function kirim(penggunaId: string, url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Madrasah-Pemilik": penggunaId },
    body: JSON.stringify(body),
    credentials: "same-origin",
  });
}

/** Coba kirim; bila offline atau server tidak terjangkau, simpan ke antrean. */
export async function kirimAtauAntre(penggunaId: string, url: string, body: unknown, label: string): Promise<HasilKirim> {
  try {
    const res = await kirim(penggunaId, url, body);
    if (res.ok) return { status: "terkirim", data: await res.json() };
    if (res.status >= 500 || res.status === 401 || res.status === 408 || res.status === 429) throw new Error("server");
    const j = await res.json().catch(() => ({}));
    return { status: "ditolak", pesan: (j as { pesan?: string }).pesan ?? `Gagal (${res.status})` };
  } catch {
    try {
      simpan(penggunaId, [...bacaAntrean(penggunaId), { id: idBaru(), url, body, label, dibuat: new Date().toISOString() }]);
      return { status: "diantre" };
    } catch (e) {
      return { status: "ditolak", pesan: (e as Error).message };
    }
  }
}

const sedangSinkron = new Set<string>();

/** Kirim semua isi antrean. Berhenti bila masih offline. */
export async function sinkronkan(penggunaId: string): Promise<{ terkirim: number; ditolak: number; sisa: number }> {
  if (sedangSinkron.has(penggunaId)) return { terkirim: 0, ditolak: 0, sisa: bacaAntrean(penggunaId).length };
  sedangSinkron.add(penggunaId);
  let terkirim = 0;
  let ditolak = 0;
  try {
    for (const item of bacaAntrean(penggunaId)) {
      if (item.galat) continue;
      let res: Response;
      try {
        res = await kirim(penggunaId, item.url, item.body);
      } catch {
        break; // masih offline
      }
      if (res.ok) {
        hapusDariAntrean(penggunaId, item.id);
        terkirim++;
      } else if (res.status >= 500 || [401, 408, 429].includes(res.status)) {
        break;
      } else {
        const j = await res.json().catch(() => ({}));
        const pesan = (j as { pesan?: string }).pesan ?? `Ditolak server (${res.status})`;
        simpan(penggunaId, bacaAntrean(penggunaId).map((x) => (x.id === item.id ? { ...x, galat: pesan } : x)));
        ditolak++;
      }
    }
  } finally {
    sedangSinkron.delete(penggunaId);
  }
  return { terkirim, ditolak, sisa: bacaAntrean(penggunaId).length };
}

/** Simpan salinan data untuk dipakai saat offline */
export function simpanCache<T>(kunci: string, data: T) {
  try {
    const baru = JSON.stringify({ disimpan: new Date().toISOString(), data });
    const lama = localStorage.getItem(`cache_${kunci}`);
    // hanya beri tahu bila isinya berubah (abaikan cap waktu)
    if (lama && JSON.stringify(JSON.parse(lama).data) === JSON.stringify(data)) return;
    localStorage.setItem(`cache_${kunci}`, baru);
    window.dispatchEvent(new Event("cache-berubah"));
  } catch {
    /* abaikan bila penuh */
  }
}

export function bacaCache<T>(kunci: string): { disimpan: string; data: T } | null {
  try {
    const s = localStorage.getItem(`cache_${kunci}`);
    return s ? (JSON.parse(s) as { disimpan: string; data: T }) : null;
  } catch {
    return null;
  }
}
