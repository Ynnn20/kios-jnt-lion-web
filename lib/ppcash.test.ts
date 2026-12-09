import { test } from "node:test";
import assert from "node:assert/strict";
import { periode, ppCashPerMinggu } from "./ppcash.ts";

const rekap = [
  { tanggal: "2026-12-07", tagihan: "30000" }, // Senin
  { tanggal: "2026-11-30", tagihan: 10000 }, // Senin, tapi akhir bulan → ikut 23–30 Nov
  { tanggal: "2026-12-04", tagihan: 20000 },
  { tanggal: "2026-12-05", tagihan: null },
  { tanggal: "2026-12-06", tagihan: 5000 }, // Minggu: masih 1–6 Des
];

test("ppCashPerMinggu: per periode, lunas s/d tanggal setor", () => {
  assert.deepEqual(ppCashPerMinggu(rekap, "2026-12-04", 0), [
    { mulai: "2026-11-23", akhir: "2026-11-30", tagihan: 10000, disetor: 10000, sisa: 0 },
    { mulai: "2026-12-01", akhir: "2026-12-06", tagihan: 25000, disetor: 20000, sisa: 5000 },
    { mulai: "2026-12-07", akhir: "2026-12-13", tagihan: 30000, disetor: 0, sisa: 30000 },
  ]);
});

test("ppCashPerMinggu: setoran setelahnya melunasi yang paling lama dulu", () => {
  assert.deepEqual(ppCashPerMinggu(rekap, "2026-12-04", 12000).map((m) => m.sisa), [0, 0, 23000]);
  assert.deepEqual(ppCashPerMinggu(rekap, null, 999999).map((m) => m.sisa), [0, 0, 0]);
});

test("periode: sama dengan tagihan bang Baron", () => {
  assert.deepEqual(periode("2026-11-18"), { mulai: "2026-11-16", akhir: "2026-11-22" });
  for (const t of ["2026-11-23", "2026-11-29", "2026-11-30"]) assert.deepEqual(periode(t), { mulai: "2026-11-23", akhir: "2026-11-30" });
  for (const t of ["2026-12-01", "2026-12-06"]) assert.deepEqual(periode(t), { mulai: "2026-12-01", akhir: "2026-12-06" });
  // 3+ hari di ujung bulan jadi periode sendiri
  assert.deepEqual(periode("2026-12-30"), { mulai: "2026-12-28", akhir: "2026-12-31" });
  assert.deepEqual(periode("2026-12-27"), { mulai: "2026-12-21", akhir: "2026-12-27" });
});

test("periode: tiap hari jatuh di dalam periodenya, dan semua hari di periode itu sepakat", () => {
  for (let t = Date.parse("2026-01-01"); t < Date.parse("2029-01-01"); t += 864e5) {
    const iso = new Date(t).toISOString().slice(0, 10);
    const p = periode(iso);
    assert.ok(p.mulai <= iso && iso <= p.akhir, iso);
    assert.deepEqual(periode(p.mulai), p);
    assert.deepEqual(periode(p.akhir), p);
  }
});
