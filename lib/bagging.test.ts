import { test } from "node:test";
import assert from "node:assert/strict";
import { cekBagging } from "./bagging.ts";
import type { Baris } from "./rekap/umum.ts";

const t = (...baris: Baris[]) => ({ nama: "a.xlsx", isi: { kolom: [...new Set(baris.flatMap((b) => Object.keys(b)))], baris } });

test("cekBagging: daftar resi + riwayat scan", () => {
  const resi = t({ "No. Waybill": "JD1", "Apakah VOID": "" }, { "No. Waybill": "jd2", "Apakah VOID": "" }, { "No. Waybill": "JD3", "Apakah VOID": "VOID" }, { "No. Waybill": 1367604583, "Apakah VOID": "" });
  const scan = t({ "No. Waybill": "JD1", "Jenis Scan": "Scan Pick Up" }, { "No. Waybill": "JD1", "Jenis Scan": "Scan Pack" }, { "No. Waybill": "JD2", "Jenis Scan": "Scan Pick Up" });
  assert.deepEqual(cekBagging([resi, scan]), { total: 3, belum: ["1367604583", "JD2"] });
});

test("cekBagging: kolom waktu scan pack", () => {
  assert.deepEqual(cekBagging([t({ "No. Waybill": "A", "Waktu Scan Pack": "2026-12-09 20:30:00" }, { "No. Waybill": "B", "Waktu Scan Pack": null }, { "No. Waybill": "C", "Waktu Scan Pack": "-" })]).belum, ["B", "C"]);
});

test("cekBagging: 'belum scan pack' & unpack bukan bukti", () => {
  assert.deepEqual(cekBagging([t({ "No. Waybill": "A", Status: "Belum Scan Pack" }, { "No. Waybill": "B", Status: "Unpack bagging" })]).belum, ["A", "B"]);
});

test("cekBagging: tanpa data scan pack ditolak, bukan dianggap beres", () => {
  assert.throws(() => cekBagging([t({ "No. Waybill": "A", "Jenis Layanan": "EZ" })]), /tidak ada data Scan Pack/);
  assert.throws(() => cekBagging([t({ Nama: "A" })]), /No\. Waybill/);
  assert.throws(() => cekBagging([t({ "No. Waybill": "" })]), /Tidak ada resi/);
});
