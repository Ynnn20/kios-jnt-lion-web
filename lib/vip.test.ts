import { test } from "node:test";
import assert from "node:assert/strict";
import { vipPerBulan } from "./vip.ts";

const rekap = [
  { tanggal: "2026-11-03", tagihan_vip: "100000" },
  { tanggal: "2026-11-20", tagihan_vip: 50000 },
  { tanggal: "2026-12-02", tagihan_vip: 80000 },
  { tanggal: "2026-12-05", tagihan_vip: null },
];

test("vipPerBulan: dijumlah per bulan, urut lama → baru", () => {
  assert.deepEqual(vipPerBulan(rekap, 0), [
    { bulan: "2026-11", tagihan: 150000, disetor: 0, sisa: 150000 },
    { bulan: "2026-12", tagihan: 80000, disetor: 0, sisa: 80000 },
  ]);
});

test("vipPerBulan: setoran melunasi bulan paling lama dulu", () => {
  const [nov, des] = vipPerBulan(rekap, 170000);
  assert.deepEqual([nov.disetor, nov.sisa], [150000, 0]);
  assert.deepEqual([des.disetor, des.sisa], [20000, 60000]);
  // setoran lebih besar dari semua tagihan: tidak ada sisa minus
  assert.deepEqual(vipPerBulan(rekap, 999999).map((b) => b.sisa), [0, 0]);
});
