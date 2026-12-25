import { expect, test } from "@playwright/test";
import { masuk } from "./bantuan";

test.beforeEach(async ({ page }) => { await masuk(page, "admin"); });

test("atur lokasi madrasah dan radius", async ({ page }) => {
  await page.goto("/admin/pengaturan");
  await page.locator('input[name="lat"]').fill("-4.0712");
  await page.locator('input[name="lng"]').fill("122.0451");
  await page.locator('input[name="radiusMeter"]').fill("200");
  const area = page.locator("form").filter({ has: page.getByRole("heading", { name: "Area absen" }) });
  await area.getByRole("button", { name: "Simpan" }).click();
  await expect(area.getByText("Tersimpan")).toBeVisible();
});

test("tambah guru baru dan login dengan kata sandi awal", async ({ page, browser }) => {
  await page.goto("/admin/pengguna");
  await page.getByRole("button", { name: "Tambah pegawai", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Tambah pegawai" });
  await panel.getByLabel("Nama lengkap dan gelar *").fill("Hasnah Uji Coba");
  await panel.getByLabel("Nama pengguna (untuk login) *").fill("hasnah.uji");
  await panel.getByLabel(/Kata sandi awal/).fill("sandiawal1");
  await panel.getByRole("button", { name: "Tambah pegawai", exact: true }).click();
  await expect(panel.getByText(/Akun hasnah.uji dibuat/)).toBeVisible();

  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await masuk(p2, "hasnah.uji", "sandiawal1");
  await expect(p2).toHaveURL(/\/guru$/);
  await expect(p2.getByText("Tidak ada jadwal mengajar hari ini.")).toBeVisible();
  await ctx.close();
});

test("impor siswa dari salinan Excel", async ({ page }) => {
  await page.goto("/admin/siswa");
  await page.getByRole("button", { name: "Impor Excel" }).click();
  const panel = page.getByRole("dialog", { name: "Impor siswa dari Excel" });
  await panel.locator('textarea[name="data"]').fill(
    "NIS\tNISN\tNama\tL/P\tKelas\n9901\t0099000001\tUji Impor Satu\tL\tVII A\n9902\t0099000002\tUji Impor Dua\tP\tVII A",
  );
  await panel.getByRole("button", { name: "Impor", exact: true }).click();
  await expect(page.getByText("Impor selesai: 2 siswa baru, 0 diperbarui.")).toBeVisible();
  // impor ulang dengan NIS sama → diperbarui, bukan dobel
  await panel.locator('textarea[name="data"]').fill("9901\t0099000001\tUji Impor Satu Revisi\tL\tVII A");
  await panel.getByRole("button", { name: "Impor", exact: true }).click();
  await expect(page.getByText("Impor selesai: 0 siswa baru, 1 diperbarui.")).toBeVisible();
});

test("impor dengan kelas tidak dikenal ditolak tanpa menyimpan apa pun", async ({ page }) => {
  await page.goto("/admin/siswa");
  await page.getByRole("button", { name: "Impor Excel" }).click();
  const panel = page.getByRole("dialog", { name: "Impor siswa dari Excel" });
  await panel.locator('textarea[name="data"]').fill("9903\t\tUji Salah\tL\tX Z");
  await panel.getByRole("button", { name: "Impor", exact: true }).click();
  await expect(page.getByText(/kelas "X Z" tidak ada/)).toBeVisible();
});

test("jadwal bentrok ditolak", async ({ page }) => {
  await page.goto("/admin/jadwal");
  await page.getByRole("button", { name: "Tambah jadwal", exact: true }).click();
  const panel = page.getByRole("dialog", { name: /^Tambah jadwal/ });
  // jadwal contoh sudah mengisi Senin jam 1–2 untuk setiap kelas
  await panel.locator('select[name="hari"]').selectOption("1");
  await panel.getByLabel("Jam mulai").selectOption("1");
  await panel.getByLabel("Jam selesai").selectOption("2");
  await panel.locator('select[name="mapelId"]').selectOption({ index: 1 });
  await panel.locator('select[name="guruId"]').selectOption({ index: 1 });
  await panel.getByRole("button", { name: "Tambah jadwal", exact: true }).click();
  await expect(page.getByText(/^Bentrok:/)).toBeVisible();
});

test("jadwal diubah di tempat, tanpa menghapusnya", async ({ page }) => {
  await page.goto("/admin/jadwal");
  const kotak = page.getByRole("link", { name: /^Ubah .+, Senin jam 7$/ });
  const alamat = await kotak.getAttribute("href");
  await kotak.click();
  const panel = page.getByRole("dialog", { name: /^Ubah / });
  await panel.getByLabel("Jam selesai").selectOption("7");
  await panel.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("link", { name: "Isi Senin jam 8" })).toBeVisible();
  expect(await kotak.getAttribute("href")).toBe(alamat);

  await page.getByRole("link", { name: "Isi Senin jam 8" }).click();
  await expect(page.getByRole("dialog", { name: "Isi Senin jam 8" }).getByLabel("Jam mulai")).toHaveValue("8");
});
