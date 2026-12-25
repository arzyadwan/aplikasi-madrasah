import type { Metadata } from "next";
import Link from "next/link";
import { wajibLogin } from "@/lib/auth";
import { HONOR_JAM } from "@/lib/menu";
import { db } from "@/lib/db";
import { ringkasanJamMengajar } from "@/lib/data-jam-mengajar";
import { aturDariPengaturan, semesterDari, semesterDariKode, semesterSebelumnya, type HasilJamMengajar, type StatusJam } from "@/lib/jam-mengajar";
import { formatTanggal, tanggalLokal } from "@/lib/waktu";
import { BarProgres, ChipFilter, DeretChip, KepalaHalaman, KosongTenang, Lencana, NamaAvatar, PanelDaftar, Tabel } from "@/components/ui";

export const metadata: Metadata = { title: "Jam mengajar" };

const STATUS = {
  memenuhi: { label: "Memenuhi kuota", nada: "hijau" },
  jadwal: { label: "Jadwal di bawah kuota", nada: "kuning" },
  kurang: { label: "Belum memenuhi", nada: "merah" },
  belum: { label: "Tidak dinilai", nada: "netral" },
} as const satisfies Record<StatusJam, { label: string; nada: string }>;
const PILIHAN = ["kurang", "jadwal", "memenuhi"] as const;

function Capaian({ g }: { g: HasilJamMengajar }) {
  const persen = g.jpSeharusnya ? Math.round((g.terlaksana * 100) / g.jpSeharusnya) : null;
  return (
    <div className="space-y-1.5">
      <p className="flex items-baseline justify-between gap-3 text-[12.5px] text-slate-600 tabular-nums">
        <span><b className="text-slate-900">{g.terlaksana}</b> {g.jpSeharusnya > 0 && `dari ${g.jpSeharusnya} `}jam</span>
        {persen != null && <span className="font-semibold text-slate-900">{persen}%</span>}
      </p>
      {persen != null && <BarProgres segmen={[{ nilai: persen, nada: "hijau" }]} />}
      {g.jpPengganti > 0 && <p className="text-xs text-slate-500">Termasuk {g.jpPengganti} jam menggantikan guru lain</p>}
    </div>
  );
}

export default async function HalamanJamMengajar({ searchParams }: PageProps<"/kepala/jam-mengajar">) {
  const u = await wajibLogin(["KEPALA", "ADMIN"]);
  const sp = await searchParams;
  const hariIni = tanggalLokal();
  const atur = aturDariPengaturan(await db.pengaturan.findUnique({ where: { id: 1 } }));
  const sekarang = semesterDari(hariIni, atur);
  const semester = (typeof sp.semester === "string" ? semesterDariKode(sp.semester, atur) : null) ?? sekarang;
  const sebelumnya = semesterSebelumnya(sekarang, atur);
  const filter = PILIHAN.find((f) => f === sp.filter);
  const data = await ringkasanJamMengajar(semester, hariIni, atur);
  const daftar = filter ? data.daftar.filter((g) => g.status === filter) : data.daftar;
  const tautan = (kode: string, f: string = filter ?? "") => `/kepala/jam-mengajar?semester=${kode}${f ? `&filter=${f}` : ""}`;

  const target = data.targetSampaiHariIni;
  const mulai = data.semester.dari;
  const tanpaCatatan = mulai > semester.sampai;
  const belumAdaTanggal = !atur.ganjilMulai || !atur.ganjilSelesai || !atur.genapMulai || !atur.genapSelesai;

  return (
    <div className="min-w-0 space-y-5">
      <KepalaHalaman
        jejak={[{ label: "Laporan" }, { label: HONOR_JAM.judul }]}
        judul={HONOR_JAM.judul} tab={{ daftar: HONOR_JAM.tab, aktif: "/kepala/jam-mengajar" }}
        keterangan={<>Semester {semester.nama}, {formatTanggal(semester.dari, false)} sampai {formatTanggal(semester.sampai, false)}.
          {u.peran === "ADMIN" && belumAdaTanggal && <> <Link href="/admin/pengaturan?tab=waktu#semester" className="font-medium text-utama-700 hover:underline">Atur tanggal semester</Link></>}
        </>}
        aksi={<DeretChip label="Semester">
          <ChipFilter aktif={semester.kode === sekarang.kode} href={tautan(sekarang.kode)}>Semester ini</ChipFilter>
          <ChipFilter aktif={semester.kode === sebelumnya.kode} href={tautan(sebelumnya.kode)}>Semester sebelumnya</ChipFilter>
        </DeretChip>}
      />

      {tanpaCatatan ? (
        <div className="rounded-xl border border-slate-200 bg-white"><KosongTenang>Belum ada jurnal di aplikasi untuk semester ini.</KosongTenang></div>
      ) : (
        <PanelDaftar
          alat={<>
            <DeretChip label="Filter status">
              <ChipFilter aktif={!filter} jumlah={data.daftar.length} href={tautan(semester.kode, "")}>Semua guru</ChipFilter>
              {PILIHAN.map((f) => <ChipFilter key={f} aktif={filter === f} jumlah={data.daftar.filter((g) => g.status === f).length} href={tautan(semester.kode, f)}>{STATUS[f].label}</ChipFilter>)}
            </DeretChip>
            <p className="text-[12.5px] text-slate-500">Dihitung sejak {formatTanggal(mulai, false)}{mulai !== semester.dari && ", saat jurnal pertama diisi"}. Kuota {atur.kuota} jam per pekan{target > 0 && `, jadi ${target} jam sampai ${hariIni < semester.sampai ? "hari ini" : "akhir semester"}`}.</p>
          </>}
          kaki={<span>Menampilkan {daftar.length} dari {data.daftar.length} guru. Jam pelajaran dihitung dari jurnal yang diisi.</span>}>
          <div className="divide-y divide-slate-100 md:hidden">
            {!daftar.length && <KosongTenang>Tidak ada guru pada filter ini.</KosongTenang>}
            {daftar.map((g) => (
              <article key={g.id} className="min-w-0 space-y-3 p-4">
                <NamaAvatar nama={g.nama} href={`/pegawai/${g.id}`} keterangan={g.jpPerMinggu ? `Jadwal ${g.jpPerMinggu} jam per pekan` : "Tanpa jadwal tetap"} />
                <Capaian g={g} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Lencana nada={STATUS[g.status].nada}>{STATUS[g.status].label}</Lencana>
                  {g.persen != null && <span className="text-xs text-slate-500 tabular-nums">{g.persen}% dari kuota</span>}
                </div>
              </article>
            ))}
          </div>
          <div className="hidden md:block">
            <Tabel lengket>
              <thead><tr><th>Guru</th><th>Jadwal per pekan</th><th className="w-[30%]">Terlaksana dari jadwalnya</th><th>Dibanding kuota</th><th>Status</th></tr></thead>
              <tbody>
                {!daftar.length && <tr><td colSpan={5}><KosongTenang>Tidak ada guru pada filter ini.</KosongTenang></td></tr>}
                {daftar.map((g) => <tr key={g.id}>
                  <td><NamaAvatar nama={g.nama} href={`/pegawai/${g.id}`} /></td>
                  <td className="text-slate-600 tabular-nums">{g.jpPerMinggu ? <><b className="text-slate-900">{g.jpPerMinggu}</b> dari {atur.kuota} jam</> : "Tanpa jadwal tetap"}</td>
                  <td className="pr-10"><Capaian g={g} /></td>
                  <td className="text-slate-600 tabular-nums">{g.persen == null ? "–" : <><b className="text-slate-900">{g.persen}%</b> dari {target} jam</>}</td>
                  <td><Lencana nada={STATUS[g.status].nada}>{STATUS[g.status].label}</Lencana></td>
                </tr>)}
              </tbody>
            </Tabel>
          </div>
        </PanelDaftar>
      )}
    </div>
  );
}
