import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useSaya } from "@/lib/sesi";
import { tanggalDiZona } from "@/lib/waktu";

/** Tanggal yang dilihat di tab Guru dan Periksa; mengikuti tanggal yang dibawa dari papan. */
export function useTanggalTab() {
  const { zona, pengguna } = useSaya();
  const param = useLocalSearchParams<{ tanggal?: string; catatan?: string; buka?: string; akun?: string }>();
  // Parameter tab bertahan saat berganti akun; jangan pakai bawaan akun lain
  const { tanggal: dibawa, catatan, buka } = param.akun === pengguna.id ? param : {} as Partial<typeof param>;
  const hariIni = tanggalDiZona(zona);
  const [tanggal, setTanggal] = useState(dibawa && dibawa <= hariIni ? dibawa : hariIni);
  useEffect(() => {
    if (dibawa && /^\d{4}-\d{2}-\d{2}$/.test(dibawa)) setTanggal(dibawa);
  }, [dibawa, buka]);
  return { tanggal, setTanggal, hariIni, dituju: catatan || null, buka };
}

