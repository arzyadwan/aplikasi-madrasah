import { expect, test } from "@playwright/test";
import { hariJumat, masuk } from "./bantuan";

test.skip(hariJumat(), "Madrasah libur pada hari Jumat");

test("beranda menampilkan ringkasan hari ini", async ({ page }) => {
  await masuk(page, "kepala");
  await expect(page.getByRole("heading", { name: "Beranda" })).toBeVisible();
  await expect(page.getByText("Pegawai hadir")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Perlu tindakan" })).toBeVisible();
  await page.getByRole("button", { name: "Kehadiran siswa" }).click();
  await expect(page.getByText("H, S, I, A dihitung per jam pelajaran")).toBeVisible();
});

test("kepala memeriksa jurnal, guru melihat catatan, jurnal terkunci", async ({ page, browser }) => {
  await masuk(page, "kepala");
  await page.goto("/kepala/jurnal");
  const kartu = page.getByRole("article").filter({ hasText: "mad wajib" });
  await expect(kartu).toBeVisible();
  await kartu.getByLabel(/^Catatan untuk /).fill("Bagus, lanjutkan latihan tajwid.");
  await kartu.getByRole("button", { name: "Periksa" }).click();
  await expect(kartu.getByText(/^Diperiksa/)).toBeVisible();

  const ctx = await browser.newContext();
  const guru = await ctx.newPage();
  await masuk(guru, "guru01");
  await guru.goto("/guru/riwayat");
  await expect(guru.getByText("Bagus, lanjutkan latihan tajwid.")).toBeVisible();
  await guru.goto("/guru");
  await guru.locator('a[href^="/guru/isi?jadwal="]').first().click();
  await expect(guru.getByText(/Sudah diperiksa kepala madrasah/)).toBeVisible();
  await expect(guru.getByRole("button", { name: "Simpan perubahan" })).toHaveCount(0);
  await ctx.close();
});

test("kehadiran guru menampilkan foto dan jarak", async ({ page }) => {
  await masuk(page, "kepala");
  await page.goto("/kepala/guru");
  const baris = page.locator("tbody tr").filter({ has: page.getByAltText(/^Foto /) }).first();
  await expect(baris).toContainText("Hadir");
  await expect(baris).toContainText(/sekitar [\d.]+ m/);
});
