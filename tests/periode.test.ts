import assert from "node:assert/strict";
import test from "node:test";
import { bulanDibuka, bulanRekap, periodeRekap, validTutup } from "../src/lib/periode";
import { tambahHari } from "../src/lib/waktu";

test("tutup tanggal 25: Desember dihitung 26 November sampai 25 Desember", () => {
  assert.deepEqual(periodeRekap("2026-12", 25), { awal: "2026-11-26", akhir: "2026-12-25" });
  assert.deepEqual(periodeRekap("2027-01", 25), { awal: "2026-12-26", akhir: "2027-01-25" });
});

test("tanggal tutup yang tidak ada di bulan pendek memakai hari terakhir bulan itu", () => {
  assert.deepEqual(periodeRekap("2026-11", 31), { awal: "2026-11-01", akhir: "2026-11-30" });
  assert.deepEqual(periodeRekap("2027-02", 30), { awal: "2027-01-31", akhir: "2027-02-28" });
  assert.deepEqual(periodeRekap("2027-03", 30), { awal: "2027-03-01", akhir: "2027-03-30" });
});

test("tidak ada hari yang terlewat atau dihitung di dua bulan, untuk semua tanggal tutup", () => {
  for (let tutup = 1; tutup <= 31; tutup++) for (let i = 0; i < 26; i++) {
    const b = (n: number) => `${2027 + Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
    const ini = periodeRekap(b(i), tutup);
    assert.equal(periodeRekap(b(i + 1), tutup).awal, tambahHari(ini.akhir, 1), `tutup ${tutup}, ${b(i)}`);
    assert.equal(bulanRekap(ini.awal, tutup), b(i));
    assert.equal(bulanRekap(ini.akhir, tutup), b(i));
  }
});

test("setelah tanggal 25 hitungan masuk ke bulan berikutnya", () => {
  assert.equal(bulanRekap("2026-12-25", 25), "2026-12");
  assert.equal(bulanRekap("2026-12-26", 25), "2027-01");
});

test("rekap yang baru ditutup tetap dibuka lebih dulu selama sepekan", () => {
  assert.equal(bulanDibuka("2026-12-25", 25), "2026-12");
  assert.equal(bulanDibuka("2026-12-26", 25), "2026-12");
  assert.equal(bulanDibuka("2027-01-01", 25), "2026-12");
  assert.equal(bulanDibuka("2027-01-02", 25), "2027-01");
});

test("tanggal tutup harus bilangan bulat 1 sampai 31", () => {
  for (const x of [1, 25, 31]) assert.equal(validTutup(x), true);
  for (const x of [0, 32, 25.5, null, undefined, NaN]) assert.equal(validTutup(x), false);
});
