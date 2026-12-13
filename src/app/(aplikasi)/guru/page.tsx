import { KepalaHalaman, KartuPerhatian, Panel, TautanTombol } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { dataHariIni } from "@/lib/data-guru";
import { keDbDate, tanggalLokal, ZONA } from "@/lib/waktu";
import { LABEL_STATUS_GURU } from "@/lib/tipe";
import { DaftarHariIni } from "./daftar-hari-ini";

export const metadata: Metadata = { title: "Hari Ini" };

export default async function HalamanHariIni() {
  const u = await wajibLogin();
  const tanggal = tanggalLokal();
  const [data, absen] = await Promise.all([
    dataHariIni(u.id, tanggal),
    db.absensiGuru.findUnique({
      where: { penggunaId_tanggal: { penggunaId: u.id, tanggal: keDbDate(tanggal) } },
      select: { status: true, waktuMasuk: true },
    }),
  ]);

  return (
    <div className="space-y-5">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Jadwal saya" }]} judul="Jadwal saya" keterangan={`Assalamu’alaikum, ${u.nama.split(" ")[0]} · ${data.tanggalTeks}`} />

      <KartuPerhatian judul="Absen saya" nada={absen ? "hijau" : "kuning"} aksi={!absen && <TautanTombol href="/guru/absen">Absen sekarang</TautanTombol>}>
          <p className="text-sm text-slate-600">
            {absen
              ? `${LABEL_STATUS_GURU[absen.status]} · tercatat ${new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(absen.waktuMasuk)}`
              : "Anda belum absen hari ini."}
          </p>
      </KartuPerhatian>

      <DaftarHariIni data={data} zona={ZONA} />

      <Panel judul="Menggantikan guru lain?">
        <p className="mb-3 text-sm text-slate-600">
          Bila ada guru berhalangan, Anda bisa mengisi absen dan jurnal kelasnya sebagai guru pengganti.
        </p>
        <TautanTombol href="/guru/pengganti" varian="garis">Lihat jadwal hari ini</TautanTombol>
      </Panel>
    </div>
  );
}
