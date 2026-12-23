import { BerandaGuru } from "@/components/beranda-guru";
import { LayarPapan } from "@/components/layar-papan";
import { useSaya } from "@/lib/sesi";

export default function Beranda() {
  const { pengguna } = useSaya();
  return pengguna.peran === "GURU" || pengguna.mengajar ? <BerandaGuru /> : <LayarPapan />;
}
