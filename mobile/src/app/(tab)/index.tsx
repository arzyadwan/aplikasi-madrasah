import { BerandaGuru } from "@/components/beranda-guru";
import { HariKartu } from "@/components/hari-kartu";
import { LayarPapan } from "@/components/layar-papan";
import { useSaya } from "@/lib/sesi";
import { useTampilanKartu } from "@/lib/tampilan";

export default function Beranda() {
  const { pengguna } = useSaya();
  const kartu = useTampilanKartu();
  if (pengguna.peran !== "GURU" && !pengguna.mengajar) return <LayarPapan />;
  return kartu ? <HariKartu /> : <BerandaGuru />;
}
