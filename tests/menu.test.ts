import test from "node:test";
import assert from "node:assert/strict";
import { itemAktif } from "../src/lib/menu";

const item = [
  { href: "/guru" },
  { href: "/laporan" },
  { href: "/laporan/pegawai", cocok: ["/kepala/jam-mengajar"] },
  { href: "/admin/siswa", cocok: ["/admin/kelas"] },
  { href: "/admin/jadwal", cocok: ["/admin/mapel"] },
  { href: "/guru/absen" },
] as const;
test("itemAktif memilih awalan terpanjang dan alias", () => {
  assert.equal(itemAktif("/laporan", item), "/laporan");
  assert.equal(itemAktif("/laporan/pegawai", item), "/laporan/pegawai");
  assert.equal(itemAktif("/kepala/jam-mengajar", item), "/laporan/pegawai");
  assert.equal(itemAktif("/admin/kelas", item), "/admin/siswa");
  assert.equal(itemAktif("/admin/mapel", item), "/admin/jadwal");
  assert.equal(itemAktif("/guru/absen", item), "/guru/absen");
  assert.equal(itemAktif("/guru/absen", [{ href: "/guru" }]), "/guru");
  assert.equal(itemAktif("/lainnya", item), undefined);
});
