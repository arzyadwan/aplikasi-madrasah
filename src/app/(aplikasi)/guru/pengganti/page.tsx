import { KepalaHalaman, KosongTenang, Lencana, NamaAvatar, Panel, Tabel, TautanTombol } from "@/components/ui";
import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { TandaLibur } from "@/components/tanda-libur";
import { semuaJadwalTanggal } from "@/lib/data-guru";
import { formatTanggal, tanggalLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Guru Pengganti" };

export default async function HalamanPengganti() {
  const u = await wajibLogin(["GURU", "KEPALA"]);
  const tanggal = tanggalLokal();
  const jadwal = (await semuaJadwalTanggal(tanggal)).filter((j) => j.guru.id !== u.id);

  return (
    <div className="space-y-4">
      <KepalaHalaman jejak={[{ label: "Hari ini" }, { label: "Jadwal saya", href: "/guru" }, { label: "Guru pengganti" }]} judul="Guru pengganti" samping={<TandaLibur tanggal={tanggal} />} keterangan={`${formatTanggal(tanggal)}, pilih jadwal yang Anda gantikan`} />
      <Panel judul="Jadwal guru lain" jumlah={jadwal.length} tanpaPadding>
        {jadwal.length === 0 ? <KosongTenang>Tidak ada jadwal lain hari ini.</KosongTenang> : <>
          <div className="divide-y divide-slate-100 md:hidden">
            {jadwal.map((j) => (
              <article key={j.id} className="min-w-0 space-y-3 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <strong className="block break-words text-sm text-slate-900">{j.kelas.nama}</strong>
                    <span className="text-xs text-slate-500">{j.jamMulai}–{j.jamSelesai}, {j.waktu.replaceAll(":", ".")}, {j.mapel.nama}</span>
                  </div>
                  {j.pertemuan ? <Lencana nada="hijau">Diisi</Lencana> : <TautanTombol href={`/guru/isi?jadwal=${j.id}`} varian="garis">Gantikan</TautanTombol>}
                </div>
                <div className="min-w-0 text-xs text-slate-500">
                  <NamaAvatar nama={j.guru.nama} />
                </div>
                {j.pertemuan && <span className="block text-xs text-slate-500">Diisi {j.pertemuan.namaGuru}</span>}
              </article>
            ))}
          </div>
          <div className="hidden md:block">
          <Tabel>
          <thead>
            <tr><th>Jam</th><th>Kelas</th><th>Mapel</th><th>Guru</th><th></th></tr>
          </thead>
          <tbody>
            {jadwal.map((j) => (
              <tr key={j.id}>
                <td className="whitespace-nowrap">{j.jamMulai}–{j.jamSelesai}<br /><span className="text-xs text-slate-500">{j.waktu.replaceAll(":", ".")}</span></td>
                <td>{j.kelas.nama}</td>
                <td>{j.mapel.nama}</td>
                <td><NamaAvatar nama={j.guru.nama} /></td>
                <td className="text-right">
                  {j.pertemuan ? (
                    <Lencana nada="hijau">Diisi {j.pertemuan.namaGuru}</Lencana>
                  ) : (
                    <TautanTombol href={`/guru/isi?jadwal=${j.id}`} varian="garis">Gantikan</TautanTombol>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          </Tabel>
          </div>
        </>}
      </Panel>
    </div>
  );
}
