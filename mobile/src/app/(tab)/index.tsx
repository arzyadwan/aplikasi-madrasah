import { HariKartu } from "@/components/hari-kartu";
import { LayarPapan } from "@/components/layar-papan";
import { useSaya } from "@/lib/sesi";

export default function Beranda() {
  const { pengguna } = useSaya();
  if (pengguna.peran !== "GURU" && !pengguna.mengajar) return <LayarPapan />;
  return <HariKartu />;
}
