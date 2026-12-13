import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ringkasanJamMengajar } from "@/lib/data-jam-mengajar";
import { aturDariPengaturan, semesterDari, semesterDariKode, semesterSebelumnya } from "@/lib/jam-mengajar";
import { formatTanggal, tanggalLokal } from "@/lib/waktu";
import { BarProgres, ChipFilter, DeretChip, DeretKartuAngka, KepalaHalaman, KartuAngka, KosongTenang, Lencana, NamaAvatar, Panel, Tabel } from "@/components/ui";

export const metadata: Metadata = { title: "Jam mengajar" };

const filterSah = ["", "kurang", "memenuhi", "jadwal"] as const;

export default async function HalamanJamMengajar({ searchParams }: PageProps<"/kepala/jam-mengajar">) {
  await wajibLogin(["KEPALA", "ADMIN"]);
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const atur = aturDariPengaturan(await db.pengaturan.findUnique({ where: { id: 1 } }));
  const sekarang = semesterDari(hariIni, atur);
  const semester = (typeof sp.semester === "string" ? semesterDariKode(sp.semester, atur) : null) ?? sekarang;
  const sebelumnya = semesterSebelumnya(sekarang, atur);
  const filter = filterSah.includes(sp.filter as typeof filterSah[number]) ? sp.filter : "";
  const data = await ringkasanJamMengajar(semester, hariIni, atur);
  const daftar = data.daftar.filter((g) =>
    filter === "kurang" ? g.status === "kurang" :
    filter === "memenuhi" ? g.status === "memenuhi" :
    filter === "jadwal" ? g.jadwalKurang : true,
  );
  const tautan = (kode: string, f = filter) => `/kepala/jam-mengajar?semester=${kode}${f ? `&filter=${f}` : ""}`;

  return (
    <div className="space-y-4">
      <KepalaHalaman
        jejak={[{ label: "Lainnya" }, { label: "Jam mengajar" }]}
        judul="Jam mengajar"
        keterangan={<>{semester.nama} · {formatTanggal(semester.dari, false)} – {formatTanggal(semester.sampai, false)} · kuota {atur.kuota} JP/pekan
          {!atur.ganjilMulai || !atur.ganjilSelesai || !atur.genapMulai || !atur.genapSelesai ? <> · <a href="/admin/pengaturan#sec-semester" className="text-utama-700 hover:underline">Atur tanggal semester</a></> : null}
        </>}
        aksi={<DeretChip label="Semester">
          <ChipFilter aktif={semester.kode === sekarang.kode} href={tautan(sekarang.kode)}>Semester ini</ChipFilter>
          <ChipFilter aktif={semester.kode === sebelumnya.kode} href={tautan(sebelumnya.kode)}>Semester sebelumnya</ChipFilter>
        </DeretChip>}
      />

      <DeretKartuAngka>
        <KartuAngka label="Memenuhi kuota" nilai={data.ringkasan.memenuhi} penyebut={data.daftar.length} nadaNilai="hijau"
          progres={[{ nilai: data.daftar.length ? data.ringkasan.memenuhi * 100 / data.daftar.length : 0, nada: "hijau" }]} />
        <KartuAngka label="Belum memenuhi" nilai={data.ringkasan.kurang} nadaNilai={data.ringkasan.kurang ? "merah" : undefined} />
        <KartuAngka label="Target s.d. hari ini" nilai={data.targetSampaiHariIni} satuan="JP"
          keterangan={`Target semester ${data.targetSemester} JP · ${data.mingguEfektif} pekan efektif`} />
        <KartuAngka label="Rata-rata capaian" nilai={`${data.ringkasan.rataRataPersen}%`} />
      </DeretKartuAngka>

      <Panel judul="Daftar guru" jumlah={daftar.length} tanpaPadding
        aksi={<DeretChip>
          <ChipFilter aktif={!filter} href={tautan(semester.kode, "")}>Semua</ChipFilter>
          <ChipFilter aktif={filter === "kurang"} href={tautan(semester.kode, "kurang")}>Belum memenuhi</ChipFilter>
          <ChipFilter aktif={filter === "memenuhi"} href={tautan(semester.kode, "memenuhi")}>Memenuhi</ChipFilter>
          <ChipFilter aktif={filter === "jadwal"} href={tautan(semester.kode, "jadwal")}>Jadwal di bawah kuota</ChipFilter>
        </DeretChip>}
      >
        {!daftar.length ? <KosongTenang>Belum ada guru yang sesuai filter.</KosongTenang> : <>
          <div className="divide-y divide-slate-100 md:hidden">
            {daftar.map((g) => (
              <article key={g.id} className="min-w-0 space-y-3 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <NamaAvatar nama={g.nama} />
                  <Lencana nada={g.status === "memenuhi" ? "hijau" : "merah"}>
                    {g.status === "memenuhi" ? "Memenuhi" : "Belum memenuhi"}
                  </Lencana>
                </div>
                <div className="space-y-2">
                  <p className="text-xs text-slate-600">Terlaksana {g.terlaksana} / target {data.targetSampaiHariIni} JP</p>
                  <BarProgres segmen={[{ nilai: g.persen ?? 0, nada: g.status === "memenuhi" ? "hijau" : "merah" }]} />
                  <p className="text-xs text-slate-500">Terjadwal {g.jpPerMinggu} JP/pekan · pengganti {g.jpPengganti} JP</p>
                  {g.jadwalKurang && <p className="text-xs font-medium text-amber-700">Jadwal di bawah kuota</p>}
                </div>
              </article>
            ))}
          </div>
          <div className="hidden md:block">
            <Tabel lengket>
              <thead><tr><th>Guru</th><th>Terjadwal/pekan</th><th>Terlaksana</th><th>Capaian</th><th>Status</th></tr></thead>
              <tbody>
                {daftar.map((g) => <tr key={g.id}>
                  <td><NamaAvatar nama={g.nama} /></td>
                  <td>{g.jpPerMinggu} JP{g.jadwalKurang && <span className="block text-xs text-amber-700">Di bawah kuota</span>}</td>
                  <td>{g.terlaksana} / {data.targetSampaiHariIni} JP</td>
                  <td className="min-w-40"><div className="flex items-center gap-2"><BarProgres segmen={[{ nilai: g.persen ?? 0, nada: g.status === "memenuhi" ? "hijau" : "merah" }]} /><span>{g.persen == null ? "–" : `${g.persen}%`}</span></div></td>
                  <td><Lencana nada={g.status === "memenuhi" ? "hijau" : "merah"}>{g.status === "memenuhi" ? "Memenuhi" : "Belum memenuhi"}</Lencana></td>
                </tr>)}
              </tbody>
            </Tabel>
          </div>
        </>}
      </Panel>
    </div>
  );
}
