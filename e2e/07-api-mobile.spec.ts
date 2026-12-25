import { expect, test, type APIRequestContext } from "@playwright/test";
import { fotoJpeg, hariJumat, SANDI } from "./bantuan";
import type { DataHariIni } from "../src/lib/tipe";

test.skip(hariJumat(), "Madrasah libur pada hari Jumat");

async function token(request: APIRequestContext, username: string, sandi = SANDI) {
  const res = await request.post("/api/m/login", { data: { username, password: sandi } });
  expect(res.status()).toBe(200);
  return (await res.json()).token as string;
}
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function siapkanJurnal(request: APIRequestContext, materi: string, guru: string[]) {
  for (const username of guru) {
    const t = await token(request, username);
    const respons = await request.get("/api/m/hari-ini", { headers: auth(t) });
    expect(respons.status()).toBe(200);
    const { data } = await respons.json() as { data: DataHariIni };
    const j = data.jadwal.find((item) => item.milikSaya && !item.pertemuan);
    if (!j) continue;
    const kirim = await request.post("/api/pertemuan", {
      headers: auth(t),
      data: {
        idKlien: `hp-${Date.now()}`, jadwalId: j.id, tanggal: data.tanggal, materi,
        diisiDiPerangkat: new Date().toISOString(),
        absensi: j.siswa.map((s, i) => ({ siswaId: s.id, status: i === 0 ? "I" : "H", keterangan: i === 0 ? "acara keluarga" : null })),
      },
    });
    expect(kirim.status()).toBe(200);
    return { t, tanggal: data.tanggal, jadwalId: j.id };
  }
  throw new Error("Jadwal contoh untuk uji jurnal HP tidak tersedia.");
}

test("login aplikasi HP: sandi salah ditolak, token dipakai untuk API", async ({ request }) => {
  const salah = await request.post("/api/m/login", { data: { username: "guru06", password: "keliru" } });
  expect(salah.status()).toBe(401);
  const t = await token(request, "guru06");
  const saya = await request.get("/api/m/saya", { headers: auth(t) });
  const j = await saya.json();
  expect(j.pengguna.username).toBe("guru06");
  expect(j.zona).toBe("Asia/Makassar");
  const palsu = await request.get("/api/m/saya", { headers: auth(t.slice(0, -4) + "AAAA") });
  expect(palsu.status()).toBe(401);
});

test("aplikasi HP menerima jam istirahat untuk guru, pengganti, wali kelas, dan kepala", async ({ request }) => {
  const kepala = auth(await token(request, "kepala"));
  const harapan = [{ setelah: 3, mulai: "09:30", selesai: "09:45" }, { setelah: 6, mulai: "11:45", selesai: "12:30" }];
  for (const alamat of ["/api/m/hari-ini", "/api/m/pengganti", "/api/m/pantauan"]) {
    expect((await (await request.get(alamat, { headers: kepala })).json()).istirahat, alamat).toEqual(harapan);
  }
  const wali = auth(await token(request, "guru01"));
  expect((await (await request.get("/api/m/wali", { headers: wali })).json()).istirahat).toEqual(harapan);
});

test("guru mengirim absen + jurnal dan absen GPS lewat token", async ({ request, page }) => {
  const { t, tanggal, jadwalId } = await siapkanJurnal(request, "Diisi dari aplikasi HP", ["guru06", "guru09", "guru10"]);

  const foto = `data:image/jpeg;base64,${(await fotoJpeg(page)).toString("base64")}`;
  const absen = await request.post("/api/absen-guru", {
    headers: auth(t),
    data: { idKlien: `hp-absen-${Date.now()}`, tanggal, status: "HADIR", lat: -4.0713, lng: 122.0452, akurasi: 10, foto },
  });
  expect(absen.status()).toBe(200);
  const r = await (await request.get("/api/m/riwayat", { headers: auth(t) })).json();
  expect(r.riwayat.some((x: { materi: string }) => x.materi === "Diisi dari aplikasi HP")).toBe(true);
  const lagi = await (await request.get("/api/m/hari-ini", { headers: auth(t) })).json();
  expect(lagi.absenSaya.status).toBe("HADIR");
  expect(lagi.data.jadwal.find((j: { id: string }) => j.id === jadwalId).pertemuan.materi).toBe("Diisi dari aplikasi HP");
});

test("isian milik akun lain ditolak, dan siswa yang terkirim dua kali memakai status terakhir", async ({ request }) => {
  let selesai = false;
  for (const username of ["guru02", "guru03", "guru04", "guru05", "guru07", "guru08"]) {
    const t = await token(request, username);
    const { data } = await (await request.get("/api/m/hari-ini", { headers: auth(t) })).json() as { data: DataHariIni };
    const j = data.jadwal.find((x) => x.milikSaya && !x.pertemuan);
    if (!j) continue;
    const isian = {
      idKlien: `hp-ganda-${Date.now()}`, jadwalId: j.id, tanggal: data.tanggal, materi: "Uji kirim ganda", diisiDiPerangkat: new Date().toISOString(),
      absensi: [...j.siswa.map((s) => ({ siswaId: s.id, status: "H", keterangan: null })), { siswaId: j.siswa[0].id, status: "S", keterangan: null }],
    };
    expect((await request.post("/api/pertemuan", { headers: auth(t), data: isian })).status()).toBe(200);
    const sesudah = (await (await request.get("/api/m/hari-ini", { headers: auth(t) })).json() as { data: DataHariIni }).data.jadwal.find((x) => x.id === j.id);
    expect(Object.keys(sesudah?.pertemuan?.absensi ?? {})).toHaveLength(j.siswa.length);
    expect(sesudah?.pertemuan?.absensi[j.siswa[0].id]?.status).toBe("S");
    const asing = await token(request, "guru01");
    expect((await request.post("/api/pertemuan", { headers: auth(asing), data: isian })).status()).toBe(409);
    selesai = true;
    break;
  }
  expect(selesai).toBe(true);
});

test("kepala: pantauan, jurnal, periksa, kehadiran guru, dan foto", async ({ request, page }) => {
  const materi = "Jurnal untuk diperiksa dari HP";
  const guruUji = await siapkanJurnal(request, materi, ["guru11", "guru12", "guru13"]);
  const fotoGuru = `data:image/jpeg;base64,${(await fotoJpeg(page)).toString("base64")}`;
  const absen = await request.post("/api/absen-guru", {
    headers: auth(guruUji.t),
    data: {
      idKlien: `hp-periksa-${Date.now()}`, tanggal: guruUji.tanggal, status: "HADIR",
      lat: -4.0713, lng: 122.0452, akurasi: 10, foto: fotoGuru,
    },
  });
  expect(absen.status()).toBe(200);
  const { id: absenId } = await absen.json() as { id: string };
  const t = await token(request, "kepala");
  const p = await (await request.get("/api/m/pantauan", { headers: auth(t) })).json();
  expect(p.guru.total).toBeGreaterThan(0);
  const jr = await (await request.get("/api/m/jurnal?status=belum", { headers: auth(t) })).json();
  const target = jr.jurnal.find((x: { materi: string }) => x.materi === materi);
  expect(target).toBeTruthy();
  const periksa = await request.post("/api/m/jurnal", { headers: auth(t), data: { ids: [target.id], catatan: "Dicek dari HP" } });
  expect(periksa.status()).toBe(200);
  const kg = await (await request.get("/api/m/kehadiran-guru", { headers: auth(t) })).json();
  const g = kg.guru.find((x: { absen: { id: string; adaFoto: boolean } | null }) => x.absen?.id === absenId && x.absen?.adaFoto);
  expect(g).toBeTruthy();
  const foto = await request.get(`/api/foto/${g.absen.id}`, { headers: auth(t) });
  expect(foto.headers()["content-type"]).toBe("image/jpeg");

  const guru = await token(request, "guru07");
  expect((await request.get("/api/m/pantauan", { headers: auth(guru) })).status()).toBe(403);
});

test("ganti kata sandi membuat token lama tidak berlaku", async ({ request }) => {
  const lama = await token(request, "guru08");
  const res = await request.post("/api/m/sandi", { headers: auth(lama), data: { lama: SANDI, baru: "sandibaru123" } });
  expect(res.status()).toBe(200);
  const baru = (await res.json()).token;
  expect((await request.get("/api/m/saya", { headers: auth(lama) })).status()).toBe(401);
  expect((await request.get("/api/m/saya", { headers: auth(baru) })).status()).toBe(200);
});
