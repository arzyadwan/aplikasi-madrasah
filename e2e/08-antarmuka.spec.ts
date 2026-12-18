import { expect, test } from "@playwright/test";
import { masuk } from "./bantuan";

test.use({ viewport: { width: 390, height: 850 } });

test("menu HP dapat ditutup dengan Escape dan menahan fokus", async ({ page }) => {
  await masuk(page, "guru02");
  const pembuka = page.getByRole("button", { name: "Buka menu" });
  await pembuka.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog", { name: "Menu utama" });
  await expect(menu.getByRole("button", { name: "Tutup menu" })).toBeFocused();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    await expect(page.locator("main :focus")).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(pembuka).toBeFocused();
});

test("GPS di luar area diberi status yang jelas di layar sempit", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: -4.2, longitude: 122.2, accuracy: 12 });
  await masuk(page, "guru05");
  await page.goto("/guru/absen");
  await page.getByRole("button", { name: "Ambil lokasi sekarang" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Di luar area/ })).toBeVisible();
  await expect(page.getByText("Koordinat didapat", { exact: true })).toBeVisible();
  const lokasi = await page.getByText(/Akurasi ±12 m/).boundingBox();
  const tombol = await page.getByRole("button", { name: "Perbarui lokasi" }).boundingBox();
  expect(tombol!.y).toBeGreaterThan(lokasi!.y + lokasi!.height);
});

test("semua pilihan hari muat pada jadwal HP", async ({ page }) => {
  await masuk(page, "admin");
  await page.goto("/admin/jadwal");
  const pemilih = page.getByRole("group", { name: "Pilih hari" });
  const aktif = pemilih.getByRole("button", { pressed: true });
  await expect(aktif).toBeInViewport({ ratio: 1 });
  expect(await pemilih.evaluate((el) => el.scrollWidth)).toBe(await pemilih.evaluate((el) => el.clientWidth));
  await pemilih.getByRole("button", { name: "Kamis", exact: true }).click();
  await expect(aktif).toHaveText("Kamis");
});

test("beranda kepala memakai lebar desktop tanpa gulir mendatar", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await masuk(page, "kepala");
  await expect(page.getByRole("heading", { name: "Beranda" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Perlu tindakan" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1920);
  expect((await page.getByRole("main").boundingBox())!.width).toBeGreaterThan(1500);
});
