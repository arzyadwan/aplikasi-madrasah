import { expect, test } from "@playwright/test";
import { hariMinggu, masuk } from "./bantuan";

test.skip(hariMinggu(), "Tidak ada jadwal pada hari Minggu");

test("isian offline bertahan setelah keluar dan terkirim dari akun pemilik", async ({ page, context }) => {
  await masuk(page, "guru04");
  // tunggu service worker aktif dan halaman tersimpan
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
  await page.reload();
  const tautan = page.locator('a[href^="/guru/isi?jadwal="]');
  await expect(tautan.first()).toBeVisible();
  const jumlah = await tautan.count();
  test.skip(jumlah < 1, "guru04 tidak punya jadwal hari ini");
  const hrefTerakhir = await tautan.nth(jumlah - 1).getAttribute("href");
  // buka sekali halaman isian agar tersimpan di cache
  await page.goto(await tautan.first().getAttribute("href") ?? "/guru");
  await expect(page.getByRole("heading", { level: 2, name: "Kehadiran siswa" })).toBeVisible();
  await page.goto("/guru");

  await context.setOffline(true);
  await page.goto(hrefTerakhir!);
  await expect(page.getByRole("heading", { level: 2, name: "Kehadiran siswa" })).toBeVisible();
  await page.getByLabel("Materi yang diajarkan *").fill("Materi diisi saat offline");
  await page.getByRole("button", { name: "Simpan absen & jurnal" }).click();
  await expect(page.getByText(/Tidak ada internet. Data disimpan di HP/)).toBeVisible();
  await expect(page.getByRole("button", { name: /1 menunggu/ })).toBeVisible();

  // Tahan sinkronisasi saat koneksi pulih agar giliran masuk kembali dapat diuji.
  await page.route("**/api/pertemuan", (route) => route.fulfill({ status: 503 }));
  await context.setOffline(false);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await masuk(page, "guru03");
  await expect(page.getByRole("button", { name: /menunggu/ })).toBeHidden();
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.unroute("**/api/pertemuan");
  const kirim = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/pertemuan" && response.request().method() === "POST");
  await masuk(page, "guru04");
  expect((await kirim).status()).toBe(200);
  await expect(page.getByRole("button", { name: /menunggu/ })).toBeHidden({ timeout: 20_000 });
  await page.goto("/guru/riwayat");
  await expect(page.getByText("Materi diisi saat offline")).toBeVisible();
});
