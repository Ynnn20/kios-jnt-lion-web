import { test } from "node:test";
import assert from "node:assert/strict";
import { cocokCari, kelompokSeller, langkah, nomorWa, pesanWa, rapikanNomor, umurHari, type PaketRetur } from "./retur.ts";

test("rapikanNomor", () => {
  assert.equal(rapikanNomor("0812-3456 7890"), "081234567890");
  assert.equal(rapikanNomor("+62 812 3456 7890"), "+6281234567890");
  assert.equal(rapikanNomor("  "), null);
  assert.throws(() => rapikanNomor("bukan nomor"));
  assert.throws(() => rapikanNomor("123"));
});

test("nomorWa", () => {
  assert.equal(nomorWa("081234567890"), "6281234567890");
  assert.equal(nomorWa("+6281234567890"), "6281234567890");
  assert.equal(nomorWa("6281234567890"), "6281234567890");
});

const paket = (p: Partial<PaketRetur>): PaketRetur => ({ resi: "JY1", layanan: "jnt", tujuan: null, info: "", langkah: "di_kios", sejakKios: null, hari: 0, nama: null, nomor: null, ...p });

test("langkah: yang paling akhir menang", () => {
  const w = { sudah_di_kios_at: null, dihubungi_at: null, selesai_at: null };
  assert.equal(langkah(undefined), "belum");
  assert.equal(langkah(w), "belum");
  assert.equal(langkah({ ...w, sudah_di_kios_at: "x" }), "di_kios");
  assert.equal(langkah({ ...w, sudah_di_kios_at: "x", dihubungi_at: "x" }), "dihubungi");
  assert.equal(langkah({ ...w, sudah_di_kios_at: "x", selesai_at: "x" }), "selesai");
});

test("umurHari: hari kalender WIB", () => {
  const kini = Date.parse("2026-12-10T01:00:00+07:00");
  assert.equal(umurHari("2026-12-05", kini), 5);
  assert.equal(umurHari("2026-12-09T23:59:00+07:00", kini), 1);
  assert.equal(umurHari("2026-12-11", kini), 0);
});

test("kelompokSeller: nomor sama digabung walau beda tulisan, terlama di atas", () => {
  const g = kelompokSeller([paket({ resi: "A", nomor: "0812", hari: 1 }), paket({ resi: "B", hari: 3 }), paket({ resi: "C", nomor: "+62812", hari: 5 }), paket({ resi: "D" })]);
  assert.deepEqual(g.map((x) => x.map((p) => p.resi)), [["C", "A"], ["B"], ["D"]]);
});

test("pesanWa: satu & banyak paket", () => {
  assert.equal(pesanWa([paket({ resi: "JY9", tujuan: "PADANG", nama: "Budi" })]), "Halo Kak Budi, paket retur JY9 (tujuan PADANG) sudah ada di kios J&T Cilangkap Raya. Silakan diambil jam 10.00-21.00 ya. Terima kasih 🙏");
  assert.match(pesanWa([paket({ resi: "A" }), paket({ resi: "B", layanan: "lion" })]), /ada 2 paket retur di kios J&T & Lion Parcel Cilangkap Raya:\n- A\n- B\nSilakan/);
});

test("cocokCari", () => {
  const p = paket({ resi: "JY2000870659", nama: "Toko Budi" });
  assert.ok(cocokCari(p, "0659") && cocokCari(p, "jy 2000") && cocokCari(p, "tokob"));
  assert.ok(!cocokCari(p, "9999"));
});
