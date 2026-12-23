import { Redirect } from "expo-router";
import { BerandaGuru } from "@/components/beranda-guru";
import { useSaya } from "@/lib/sesi";

export default function JadwalHariIni() {
  const { pengguna } = useSaya();
  return pengguna.peran === "GURU" || pengguna.mengajar ? <BerandaGuru hanyaJadwal /> : <Redirect href="/" />;
}
