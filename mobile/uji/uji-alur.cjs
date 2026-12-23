const { chromium, devices, expect } = require(require.resolve("@playwright/test", { paths: [__dirname + "/../.."] }));
const { mkdir } = require("node:fs/promises");
const path = require("node:path");

const OUT = process.argv[2] ?? ".";
const BASE = process.env.ALAMAT_WEB ?? "http://127.0.0.1:8090";
const SANDI_UJI = "madrasah123";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(BASE).hostname)) {
  throw new Error("Gunakan proxy lokal yang terhubung ke database contoh.");
}

async function masuk(page, username, sandi = SANDI_UJI) {
  await page.getByTestId("username").fill(username);
  await page.getByTestId("sandi").fill(sandi);
  await page.getByTestId("tombol-masuk").click();
}

function responsPost(page, alamat) {
  return page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === alamat);
}

async function tangkap(page, nama) {
  await page.screenshot({ path: path.join(OUT, nama + ".png") });
}

async function guruSatuKelas(request) {
  for (let i = 1; i <= 19; i++) {
    const username = "guru" + String(i).padStart(2, "0");
    const login = await request.post(BASE + "/api/m/login", { data: { username, password: SANDI_UJI } });
    expect(login.status()).toBe(200);
    const { token } = await login.json();
    const headers = { Authorization: "Bearer " + token };
    const hari = await request.get(BASE + "/api/m/hari-ini", { headers });
    expect(hari.status()).toBe(200);
    const { data, absenSaya } = await hari.json();
    if (!absenSaya && data.jadwal.filter((j) => j.milikSaya).length === 1) {
      const profil = await request.get(BASE + "/api/m/saya", { headers });
      expect(profil.status()).toBe(200);
      return { username, madrasah: (await profil.json()).madrasah };
    }
  }
  throw new Error("Butuh database demo baru dengan satu jadwal untuk salah satu akun guru hari ini.");
}

async function ujiGuru(browser) {
  const context = await browser.newContext({
    ...devices["Pixel 7"], deviceScaleFactor: 1, timezoneId: "Asia/Makassar",
    permissions: ["geolocation", "camera"], geolocation: { latitude: -4.0716, longitude: 122.0449, accuracy: 12 },
  });
  try {
    const page = await context.newPage();
    await page.goto(BASE);
    await expect(page.getByTestId("username")).toBeVisible();
    await tangkap(page, "1-login");
    const { username, madrasah } = await guruSatuKelas(context.request);
    const areaDiatur = madrasah.lat != null && madrasah.lng != null;
    if (areaDiatur) await context.setGeolocation({ latitude: madrasah.lat, longitude: madrasah.lng, accuracy: 12 });
    await masuk(page, username, "keliru");
    await expect(page.getByText(/Nama pengguna atau kata sandi salah/)).toBeVisible();

    await masuk(page, username);
    await page.waitForURL("**/absen");
    await expect(page.getByText(areaDiatur ? "Anda di area madrasah" : "Koordinat didapat", { exact: true })).toBeVisible();
    await tangkap(page, "2-absen");
    const [pemilih] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Ambil selfie", exact: true }).click(),
    ]);
    const foto = await page.screenshot({ type: "jpeg", clip: { x: 0, y: 0, width: 200, height: 200 } });
    await pemilih.setFiles({ name: "selfie-contoh.jpg", mimeType: "image/jpeg", buffer: foto });
    const [absen] = await Promise.all([
      responsPost(page, "/api/absen-guru"),
      page.getByRole("button", { name: "Kirim absen", exact: true }).click(),
    ]);
    expect(absen.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Absen tercatat" })).toBeVisible();

    await page.goto(BASE);
    const tugas = page.getByRole("button", { name: "Absen siswa", exact: true });
    await expect(tugas).toBeVisible();
    await tangkap(page, "3-hari-ini");
    await tugas.click();
    await page.getByRole("button", { name: /, Sakit$/ }).first().click();
    await tangkap(page, "4-siswa");
    await page.getByRole("button", { name: "Lanjut ke jurnal", exact: true }).click();
    const kirim = page.getByRole("button", { name: "Simpan absen & jurnal" });
    await kirim.click();
    await expect(page.getByText("Materi yang diajarkan wajib diisi.")).toBeVisible();
    await page.getByPlaceholder("Contoh: Pecahan senilai").fill("Uji aplikasi HP: pecahan senilai");

    // Putuskan API. Ekspor web masih perlu memuat bundel layar yang sudah terpasang di APK.
    await page.route("**/api/**", (route) => route.abort("internetdisconnected"));
    await kirim.click();
    await expect(page.getByRole("heading", { name: "Menunggu dikirim", exact: true })).toBeVisible();
    await expect(page.getByText("Masih ada isian yang menunggu dikirim")).toBeVisible();
    await page.getByRole("button", { name: "Kembali ke Hari ini" }).click();
    await expect(page.getByRole("heading", { name: "Isian tersimpan di HP" })).toBeVisible();
    await expect(page.getByText("Tugas hari ini beres")).toHaveCount(0);
    await tangkap(page, "5-menunggu");

    await context.setOffline(true);
    await page.unroute("**/api/**");
    const terkirim = responsPost(page, "/api/pertemuan");
    await context.setOffline(false);
    expect((await terkirim).status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Tugas hari ini beres" })).toBeVisible();
    await tangkap(page, "6-terkirim");
    console.log("Guru: login, GPS dan foto contoh, absen siswa, jurnal, status antre, dan sinkron ulang lulus.");
  } finally {
    await context.close();
  }
}

async function ujiKepala(browser) {
  const page = await browser.newPage({ ...devices["Pixel 7"], deviceScaleFactor: 1, timezoneId: "Asia/Makassar" });
  try {
    await page.goto(BASE);
    await masuk(page, "kepala");
    await page.getByRole("tab", { name: /Periksa/ }).click();
    await expect(page.getByText("Uji aplikasi HP: pecahan senilai", { exact: true })).toBeVisible();
    await tangkap(page, "7-jurnal-kepala");
    console.log("Kepala: jurnal yang dikirim ulang terlihat.");
  } finally {
    await page.close();
  }
}

(async () => {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({
    ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  });
  try {
    await ujiGuru(browser);
    await ujiKepala(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
