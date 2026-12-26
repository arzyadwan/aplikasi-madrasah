import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { masuk } from "./bantuan";

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ page }) => { await masuk(page, "admin"); });

const baris = (page: Page, nama: string) => page.locator("table tbody tr").filter({ hasText: nama });
const bukaUbah = async (page: Page, nama: string) => {
  await baris(page, nama).getByRole("link", { name: `Ubah ${nama}` }).click();
  const panel = page.getByRole("dialog", { name: nama });
  await expect(panel).toBeVisible();
  return panel;
};
/** Dua guru pertama di rekap yang punya jadwal */
async function duaGuru(page: Page) {
  const nama = await page.locator("table tbody tr").evaluateAll((tr) => tr.filter((r) => parseInt(r.children[3]?.textContent ?? "") > 0).map((r) => r.children[1].querySelector("span")!.textContent!));
  return nama.slice(0, 2);
}
const bulanDari = (page: Page) => page.getByRole("link", { name: "Unduh Excel" }).getAttribute("href").then((h) => new URL(h!, "http://x").searchParams.get("bulan")!);

test("jam seharusnya mengikuti jadwal dan bisa diubah per guru", async ({ page }) => {
  await page.goto("/laporan/pegawai");
  await page.getByRole("button", { name: /Ambil dari semua akun|Masukkan ke rekap/ }).click();
  await expect(page.locator("table tbody tr").first()).toBeVisible();
  await expect(page.getByText("Ditutup setiap tanggal 25.")).toBeVisible();
  const [satu, dua] = await duaGuru(page);

  // Isian lain disimpan tanpa mengunci jam yang mengikuti jadwal
  let panel = await bukaUbah(page, dua);
  await panel.getByLabel("Piket").fill("3");
  await panel.getByRole("button", { name: "Simpan" }).click();
  await expect(panel.getByText("Tersimpan.")).toBeVisible();
  await page.goto("/laporan/pegawai");
  panel = await bukaUbah(page, dua);
  await expect(panel.locator('input[name="jamSeharusnya"]')).toHaveValue("");
  await expect(panel.getByLabel("Piket")).toHaveValue("3");

  // Hanya bulan ini
  await page.goto("/laporan/pegawai");
  panel = await bukaUbah(page, satu);
  await panel.locator('input[name="jamSeharusnya"]').fill("7");
  await panel.getByRole("button", { name: "Simpan" }).click();
  await expect(panel.getByText("Tersimpan.")).toBeVisible();
  await page.goto("/laporan/pegawai");
  await expect(baris(page, satu).locator("td").nth(3)).toContainText("7jadwal");
  const bulan = await bulanDari(page);
  await page.getByRole("link", { name: /^Bulan / }).first().click();
  await expect(page).toHaveURL(/bulan=/);
  await expect(baris(page, satu).locator("td").nth(3)).not.toContainText("jadwal");

  // Mulai bulan sebelumnya dan seterusnya; ketetapan khusus bulan ini tetap menang
  panel = await bukaUbah(page, satu);
  await panel.locator('input[name="jamSeharusnya"]').fill("9");
  await panel.getByRole("radio", { name: /seterusnya/ }).check();
  await panel.getByRole("button", { name: "Simpan" }).click();
  await expect(panel.getByText("Tersimpan.")).toBeVisible();
  await page.goto(`/laporan/pegawai?bulan=${bulan}`);
  await expect(baris(page, satu).locator("td").nth(3)).toContainText("7jadwal");
});

test("Excel memisahkan jam terlaksana dan pengganti, dengan rumus yang bisa dihitung ulang", async ({ page }) => {
  await page.goto("/laporan/pegawai");
  const [satu] = await duaGuru(page);
  const res = await page.request.get((await page.getByRole("link", { name: "Unduh Excel" }).getAttribute("href"))!);
  expect(res.status()).toBe(200);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await res.body()) as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  expect(String(ws.getCell("A3").value)).toMatch(/^BULAN : \w+ \d{4} \(26 \w+( \d{4})? sampai 25 \w+ \d{4}\)$/);
  let r = 8;
  while (ws.getCell(`B${r}`).value !== satu && r < 200) r++;
  expect(ws.getCell(`F${r}`).value).toBe(7);
  expect(ws.getCell(`I${r}`).formula).toBe(`G${r}+H${r}`);
  expect(ws.getCell(`K${r}`).numFmt).toBe('0" jam"');
});

test("tanggal tutup bisa diganti dan langsung dipakai rekap", async ({ page }) => {
  const kartu = page.locator("form").filter({ has: page.getByRole("heading", { name: "Rekap bulanan" }) });
  const ganti = async (tanggal: string) => {
    await page.goto("/admin/pengaturan?tab=waktu");
    await kartu.getByLabel("Tanggal tutup").fill(tanggal);
    await expect(kartu.getByText("ikut dihitung ulang")).toBeVisible();
    await kartu.getByRole("button", { name: "Simpan" }).click();
    await expect(kartu.getByText("Tersimpan")).toBeVisible();
    await page.goto("/laporan/pegawai");
    await expect(page.getByText(`Ditutup setiap tanggal ${tanggal}.`)).toBeVisible();
  };
  await ganti("20");
  await expect(page.getByText(/^21 \w+.* sampai 20 \w+ \d{4}/)).toBeVisible();
  await ganti("25");
});

test("alamat lama jam per semester diarahkan ke rekap", async ({ page }) => {
  await page.goto("/kepala/jam-mengajar");
  await expect(page).toHaveURL(/\/laporan\/pegawai$/);
});
