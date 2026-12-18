import { expect, test } from "@playwright/test";
import { fotoJpeg, hariMinggu, masuk, pemilik } from "./bantuan";

test.skip(hariMinggu(), "Tidak ada jadwal pada hari Minggu");

test.describe("guru mengajar", () => {
  test.use({ permissions: ["geolocation"], geolocation: { latitude: -4.0716, longitude: 122.0449, accuracy: 15 } });

  test("absen hadir dengan GPS dan selfie", async ({ page }) => {
    await masuk(page, "guru01");
    await expect(page.getByText("Anda belum absen hari ini.")).toBeVisible();
    await page.getByRole("link", { name: "Absen sekarang" }).click();
    await page.getByRole("button", { name: "Ambil lokasi sekarang" }).click();
    await expect(page.getByText("Lokasi didapat", { exact: true })).toBeVisible();
    await expect(page.getByText(/Akurasi ±15 m/)).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({ name: "selfie.jpg", mimeType: "image/jpeg", buffer: await fotoJpeg(page) });
    await expect(page.getByAltText("Pratinjau selfie")).toBeVisible();
    await page.getByRole("button", { name: "Kirim absen Hadir" }).click();
    await expect(page.getByRole("heading", { name: "Kehadiran hari ini" })).toBeVisible();
    await expect(page.getByText("Jarak dari madrasah", { exact: true })).toBeVisible();
    await expect(page.getByAltText("Foto absen")).toBeVisible();
    await expect(page.getByText("Dalam area", { exact: true })).toBeVisible();

    // absen kedua di hari yang sama ditolak
    const ulang = await page.request.post("/api/absen-guru", {
      headers: await pemilik(page.request),
      data: { idKlien: "uji-absen-dobel-001", tanggal: await tanggalHariIni(page), status: "IZIN", keterangan: "uji" },
    });
    expect(ulang.status()).toBe(409);
  });

  test("absen di luar radius mengikuti pilihan admin", async ({ page, context, browser }) => {
    await context.setGeolocation({ latitude: -4.0616, longitude: 122.0449, accuracy: 5 });
    const admin = await browser.newPage();
    try {
      await masuk(admin, "admin");
      await admin.goto("/admin/pengaturan");
      const area = admin.locator("form").filter({ has: admin.getByRole("heading", { name: "Area absen" }) });
      const lintang = area.getByLabel("Lintang");
      if (await lintang.inputValue() !== "-4.0712") {
        await lintang.fill("-4.0712");
        await area.getByLabel("Bujur").fill("122.0451");
        await area.getByRole("button", { name: "Simpan", exact: true }).click();
        await expect(area.getByText("Tersimpan", { exact: true })).toBeVisible();
      }
      const aturan = admin.locator("form").filter({ has: admin.getByRole("heading", { name: "Aturan absen" }) });
      const pilih = async (nama: "Tolak" | "Terima dan beri tanda") => {
        const pilihan = aturan.getByRole("radio", { name: new RegExp(`^${nama}`) });
        if (await pilihan.isChecked()) return;
        await pilihan.check();
        await aturan.getByRole("button", { name: "Simpan", exact: true }).click();
        await expect(aturan.getByText("Tersimpan", { exact: true })).toBeVisible();
      };

      await pilih("Tolak");
      await masuk(page, "guru04");
      await page.goto("/guru/absen");
      await page.getByRole("button", { name: "Ambil lokasi sekarang" }).click();
      await expect(page.getByText(/^Di luar area \(/)).toBeVisible();
      await page.locator('input[type="file"]').setInputFiles({
        name: "selfie.jpg", mimeType: "image/jpeg", buffer: await fotoJpeg(page),
      });
      const kirim = page.getByRole("button", { name: "Kirim absen Hadir" });
      await kirim.click();
      await expect(page.getByText(/Anda berada .* dari madrasah \(batas/)).toBeVisible();

      await pilih("Terima dan beri tanda");
      await kirim.click();
      await expect(page.getByRole("heading", { name: "Kehadiran hari ini" })).toBeVisible();
      await expect(page.getByText("Di luar area", { exact: true })).toBeVisible();
    } finally {
      await admin.close();
    }
  });

  test("absen hadir tanpa foto ditolak server", async ({ page }) => {
    await masuk(page, "guru05");
    const res = await page.request.post("/api/absen-guru", {
      headers: await pemilik(page.request),
      data: { idKlien: "uji-tanpa-foto-001", tanggal: await tanggalHariIni(page), status: "HADIR", lat: -4.07, lng: 122.04 },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).pesan).toBe("Foto selfie wajib untuk absen hadir.");
  });

  test("isi absen siswa dan jurnal, lalu ubah di hari yang sama", async ({ page }) => {
    await masuk(page, "guru01");
    const item = page.locator('a[href^="/guru/isi?jadwal="]').first();
    await expect(item).toContainText("Isi absen");
    await item.click();
    await expect(page.getByRole("heading", { level: 2, name: "Kehadiran siswa" })).toBeVisible();

    const radio = page.getByRole("radiogroup");
    await radio.nth(1).getByRole("radio", { name: "A", exact: true }).click();
    await page.getByPlaceholder("Keterangan (opsional)").fill("tanpa kabar");
    await radio.nth(2).getByRole("radio", { name: "S", exact: true }).click();
    await expect(page.getByText(/Hadir 22 · Sakit 1 · Izin 0 · Alpa 1/)).toBeVisible();
    await page.getByLabel("Materi yang diajarkan *").fill("Hukum bacaan mad thabi'i");
    await page.getByLabel(/KD \/ tujuan/).fill("3.1 Memahami hukum mad");
    await page.getByRole("button", { name: "Simpan absen & jurnal" }).click();
    await expect(page).toHaveURL(/\/guru$/);
    await expect(page.locator('a[href^="/guru/isi?jadwal="]').first()).toContainText("Sudah diisi");

    // ubah di hari yang sama
    await page.locator('a[href^="/guru/isi?jadwal="]').first().click();
    await expect(page.getByText(/Anda masih bisa mengubahnya hari ini/)).toBeVisible();
    await expect(radio.nth(1).getByRole("radio", { name: "A", exact: true })).toBeChecked();
    await page.getByLabel("Materi yang diajarkan *").fill("Hukum bacaan mad thabi'i dan mad wajib");
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(page).toHaveURL(/\/guru$/);
  });

  test("isian untuk tanggal yang sudah lewat ditolak", async ({ page }) => {
    await masuk(page, "guru01");
    const href = await page.locator('a[href^="/guru/isi?jadwal="]').first().getAttribute("href");
    const jadwalId = new URL(href!, "http://x").searchParams.get("jadwal");
    const res = await page.request.post("/api/pertemuan", {
      headers: await pemilik(page.request),
      data: { idKlien: "uji-lewat-hari-001", jadwalId, tanggal: "2026-01-02", materi: "x", absensi: [] },
    });
    expect([400, 422]).toContain(res.status());
  });

  test("guru pengganti mengisi jadwal guru lain", async ({ page }) => {
    await masuk(page, "guru02");
    await page.goto("/guru/pengganti");
    const baris = page.locator("tbody tr").filter({ has: page.getByRole("link", { name: "Gantikan" }) }).first();
    await baris.getByRole("link", { name: "Gantikan" }).click();
    await expect(page.getByText(/Anda mengisi sebagai guru pengganti/)).toBeVisible();
    const mapel = page.getByLabel("Mapel yang Anda ajarkan *");
    if (await mapel.isVisible()) {
      const semula = await mapel.getByRole("option", { name: /tetap mapel semula/ }).getAttribute("value");
      await mapel.selectOption(semula!);
    }
    await page.getByLabel("Materi yang diajarkan *").fill("Tugas mandiri dari guru mapel");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Simpan absen & jurnal" }).click();
    await expect(page).toHaveURL(/\/guru$/);
    await page.goto("/guru/riwayat");
    await expect(page.getByText(/\(pengganti\)/).first()).toBeVisible();
  });
});

async function tanggalHariIni(page: import("@playwright/test").Page) {
  return page.evaluate(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar" }).format(new Date()));
}
