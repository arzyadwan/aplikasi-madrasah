const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function muat(nama, modul = {}) {
  const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, "../src/lib", nama), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const api = {};
  new Function("require", "exports", js.outputText)((k) => modul[k], api);
  return api;
}
const waktu = muat("waktu.ts");
const tugas = muat("tugas.ts", { "./waktu": waktu });
const { susunHari, letakDatang, tinggiKartu, lamaMengajar, bagianLewat, potongPelajaran, gambarPekan, tanpaGuruSaatKosong, susunNama, tataNama, JARAK_NAMA } =
  muat("garis-hari.ts", { "./waktu": waktu, "./istirahat": muat("istirahat.ts", { "./waktu": waktu }), "./tugas": tugas });

const ISTIRAHAT = [{ setelah: 4, mulai: "10:10", selesai: "10:30" }, { setelah: 7, mulai: "12:30", selesai: "13:10" }];
const p = (rentang) => ({ waktu: rentang });
const urut = (jadwal, tanpaGuru = [], istirahat = ISTIRAHAT) => susunHari(jadwal.map(p), istirahat, tanpaGuru.map(p))
  .map((b) => `${b.jenis} ${b.mulai}-${b.selesai}${b.kelas ? ` x${b.kelas.length}` : ""}`);

test("hari disusun berurutan: pelajaran, istirahat, jam kosong, lalu selesai", () => {
  assert.deepEqual(urut(["07:30–09:30", "10:30–12:30"]), [
    "pelajaran 07:30-09:30", "kosong 09:30-10:10", "istirahat 10:10-10:30", "pelajaran 10:30-12:30", "selesai 12:30-12:30",
  ]);
});

test("pelajaran satu jam dan tiga jam sama-sama jadi satu baris", () => {
  assert.deepEqual(urut(["07:30–08:10", "08:10–10:10"]), ["pelajaran 07:30-08:10", "pelajaran 08:10-10:10", "selesai 10:10-10:10"]);
});

test("istirahat di tengah pelajaran tidak jadi baris sendiri, dan tidak muncul di ujung hari", () => {
  assert.deepEqual(urut(["09:30–11:10"]), ["pelajaran 09:30-11:10", "selesai 11:10-11:10"]);
  assert.deepEqual(urut(["10:30–11:10"]), ["pelajaran 10:30-11:10", "selesai 11:10-11:10"]);
  assert.deepEqual(urut(["09:30–11:10", "13:10–13:50"]), [
    "pelajaran 09:30-11:10", "kosong 11:10-12:30", "istirahat 12:30-13:10", "pelajaran 13:10-13:50", "selesai 13:50-13:50",
  ]);
});

test("jadwal yang jamnya bertumpuk tidak menghasilkan jam kosong palsu", () => {
  assert.deepEqual(urut(["07:30–10:10", "08:10–08:50", "10:30–11:10"]), [
    "pelajaran 07:30-10:10", "pelajaran 08:10-08:50", "istirahat 10:10-10:30", "pelajaran 10:30-11:10", "selesai 11:10-11:10",
  ]);
});

test("hari tanpa jadwal, jam yang belum diatur, dan server lama tidak membuat galat", () => {
  assert.deepEqual(urut([]), []);
  assert.deepEqual(susunHari([p("")], ISTIRAHAT, []).map((b) => b.jenis), ["pelajaran"]);
  assert.deepEqual(susunHari([p("07:30–08:10"), p("10:30–11:10")], undefined).map((b) => b.jenis), ["pelajaran", "kosong", "pelajaran", "selesai"]);
});

test("kelas tanpa guru menempati jam kosong; yang bersamaan dikumpulkan", () => {
  assert.deepEqual(urut(["07:30–09:30", "10:30–12:30"], ["09:30–10:10"]), [
    "pelajaran 07:30-09:30", "tanpa-guru 09:30-10:10 x1", "istirahat 10:10-10:30", "pelajaran 10:30-12:30", "selesai 12:30-12:30",
  ]);
  assert.deepEqual(urut(["11:50–12:30"], ["09:30–10:10", "09:30–11:10"]), [
    "tanpa-guru 09:30-11:10 x2", "kosong 11:10-11:50", "pelajaran 11:50-12:30", "selesai 12:30-12:30",
  ]);
  // Sesudah jam mengajar habis: barisan tidak ditutup "selesai mengajar" di atas kartu merah
  assert.deepEqual(urut(["07:30–10:10"], ["10:30–11:10"]), ["pelajaran 07:30-10:10", "istirahat 10:10-10:30", "tanpa-guru 10:30-11:10 x1"]);
});

test("absen datang diletakkan menurut jamnya, juga bila gurunya terlambat absen", () => {
  const baris = susunHari([p("07:30–08:10"), p("10:30–11:10")], ISTIRAHAT);
  assert.equal(letakDatang(baris, "07:12"), 0);
  assert.equal(letakDatang(baris, "07:30"), 0);
  assert.equal(letakDatang(baris, "08:31"), 2); // sesudah jam kosong 08:10 yang sedang berjalan, sebelum istirahat 10:10
  assert.equal(letakDatang(baris, "13:00"), baris.length);
  assert.equal(letakDatang([], "07:12"), 0);
});

test("kelas tanpa guru hanya ditawarkan kepada guru yang kosong sepanjang jam itu", () => {
  const saya = [p("07:30–09:30"), p("10:30–12:30")];
  const kelas = (id, waktu, statusGuru = "SAKIT", pertemuan = null) => ({ id, waktu, statusGuru, pertemuan });
  const pilih = (daftar, kini) => tanpaGuruSaatKosong(daftar, saya, kini).map((k) => k.id);
  assert.deepEqual(pilih([kelas("bentrok", "08:50–10:10"), kelas("pas", "09:30–10:10"), kelas("lewat-jam", "09:30–11:10")], "09:35"), ["pas"]);
  assert.deepEqual(pilih([kelas("hadir", "09:30–10:10", "HADIR"), kelas("sudah-diisi", "09:30–10:10", "SAKIT", {})], "09:35"), []);
  // Yang gurunya sudah memberi kabar tampil sejak satu jam sebelumnya; sisanya cukup di daftar "Gantikan guru lain"
  assert.deepEqual(pilih([kelas("nanti", "13:10–13:50")], "12:10"), ["nanti"]);
  assert.deepEqual(pilih([kelas("nanti", "13:10–13:50")], "12:09"), []);
  assert.deepEqual(pilih([kelas("habis", "09:30–10:10")], "10:10"), []); // sudah lewat, tidak bisa lagi diajar
  // Guru yang belum absen datang baru dianggap tidak ada setelah 10 menit, supaya kartu merah tidak muncul tiap bel berbunyi
  assert.deepEqual(pilih([kelas("baru-mulai", "09:30–10:10", null)], "09:39"), []);
  assert.deepEqual(pilih([kelas("baru-mulai", "09:30–10:10", null)], "09:40"), ["baru-mulai"]);
});

test("kartu lebih tinggi untuk pelajaran yang lebih lama, dan mengecil setelah diisi", () => {
  const [satu, dua, tiga, empat] = [40, 80, 120, 160].map((m) => tinggiKartu(m));
  assert.ok(satu < dua && dua < tiga && tiga < empat);
  for (const m of [40, 80, 120, 160]) assert.ok(tinggiKartu(m, true) < tinggiKartu(m));
  assert.equal(tinggiKartu(0), satu); // jam belum diatur: tetap setinggi satu jam
});

test("lama pelajaran dihitung tanpa istirahat di tengahnya", () => {
  assert.equal(lamaMengajar("07:30–09:30", ISTIRAHAT), 120);
  assert.equal(lamaMengajar("09:30–11:10", ISTIRAHAT), 80);
  assert.equal(lamaMengajar("09:30–13:50", ISTIRAHAT), 200);
  assert.equal(lamaMengajar("", ISTIRAHAT), 0);
});

test("pelajaran yang melewati istirahat dipotong menjadi bagian sebelum dan sesudahnya", () => {
  const isi = (w) => potongPelajaran(w, ISTIRAHAT).map((b) => `${b.istirahat ? "ist " : ""}${b.mulai}-${b.selesai}`);
  assert.deepEqual(isi("07:30–09:30"), ["07:30-09:30"]);
  assert.deepEqual(isi("09:30–11:10"), ["09:30-10:10", "ist 10:10-10:30", "10:30-11:10"]);
  assert.deepEqual(isi("09:30–13:50"), ["09:30-10:10", "ist 10:10-10:30", "10:30-12:30", "ist 12:30-13:10", "13:10-13:50"]);
  assert.deepEqual(isi(""), []);
});

test("bagian garis yang sudah lewat dihitung dari jam sekarang", () => {
  const r = { mulai: "07:30", selesai: "09:30" };
  assert.equal(bagianLewat(r, "07:00"), 0);
  assert.equal(bagianLewat(r, "08:30"), 0.5);
  assert.equal(bagianLewat(r, "09:30"), 1);
  assert.equal(bagianLewat({ mulai: "12:30", selesai: "12:30" }, "12:29"), 0);
  assert.equal(bagianLewat({ mulai: "12:30", selesai: "12:30" }, "12:30"), 1);
});

test("gambar pekan memakai satu skala untuk semua hari, dan istirahat memotong batangnya", () => {
  const g = gambarPekan([
    { tanggal: "2026-12-26", libur: null, jadwal: [p("07:30–09:30"), p("10:30–12:30")] },
    { tanggal: "2026-12-27", libur: null, jadwal: [p("09:30–11:10")] },
    { tanggal: "2026-12-28", libur: "Libur semester", jadwal: [p("07:30–08:10")] },
    { tanggal: "2026-12-29", libur: null, jadwal: [] },
  ], ISTIRAHAT);
  assert.equal(g.length, 4);
  assert.equal(g[0].dasar.length, 2); // 07:30-10:10 dan 10:30-12:30; istirahat kedua di ujung tidak menyisakan batang
  assert.deepEqual(g[0].dasar, g[3].dasar);
  assert.equal(g[0].isi.length, 2);
  assert.equal(g[1].isi.length, 2); // terpotong istirahat
  assert.deepEqual([g[2].isi.length, g[3].isi.length], [0, 0]); // libur dan hari kosong
  for (const h of g) for (const b of [...h.dasar, ...h.isi]) assert.ok(b.kiri >= 0 && b.lebar > 0 && b.kiri + b.lebar <= 100.001);
  assert.equal(g[0].isi[0].kiri, 0);
  assert.deepEqual(gambarPekan([], ISTIRAHAT), []);
  assert.deepEqual(gambarPekan([{ tanggal: "2026-12-26", libur: null, jadwal: [] }], undefined)[0].dasar, []);
});

test("daftar nama selalu muat di layar, atau terlihat jelas masih ada lanjutannya", () => {
  for (const tinggi of [380, 445, 483, 560, 640]) for (let siswa = 1; siswa <= 45; siswa++) {
    const { kolom, tinggiSel } = tataNama(tinggi, siswa), baris = Math.ceil(siswa / kolom), sebaris = tinggiSel + JARAK_NAMA;
    assert.ok(tinggiSel >= 42 && tinggiSel <= 56, `${tinggi}/${siswa}: ${tinggiSel}`); // tetap mudah disentuh
    const terpotong = (tinggi / sebaris) % 1;
    if (baris * sebaris > tinggi) assert.ok(terpotong > 0.3 && terpotong < 0.7, `${tinggi}/${siswa}: baris terakhir harus tampak separuh, bukan ${terpotong}`);
  }
  assert.equal(tataNama(560, 9).kolom, 1); // kelas kecil: satu kolom, nama lengkapnya terbaca
  assert.equal(tataNama(483, 22).kolom, 2);
  assert.ok(11 * (tataNama(506, 22).tinggiSel + JARAK_NAMA) <= 506); // 22 siswa muat tanpa menggulir di HP 360 x 800 dengan navigasi geser
  assert.ok(tataNama(0, 22).tinggiSel >= 42); // sebelum layar terukur
});

test("nama siswa dibaca turun per kolom, dan yang sebaris sama tinggi", () => {
  const nomor = (siswa, kolom) => susunNama(siswa, kolom).map((baris) => baris.map((x) => `${x.nomor}${x.siswa}`).join(" "));
  assert.deepEqual(nomor(["a", "b", "c", "d", "e"], 2), ["1a 4d", "2b 5e", "3c"]);
  assert.deepEqual(nomor(["a", "b", "c"], 1), ["1a", "2b", "3c"]);
  assert.deepEqual(nomor([], 2), []);
});
