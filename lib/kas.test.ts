import { test } from "node:test";
import assert from "node:assert/strict";
import { geserBulan, rapikanResi, ringkasKas } from "./kas.ts";

test("ringkasKas", () => {
  const r = ringkasKas([
    { tanggal: "2026-12-01", jenis: "masuk", layanan: "jnt", metode: "qris", nominal: "15000" },
    { tanggal: "2026-12-01", jenis: "masuk", layanan: "jnt", metode: "qris", nominal: 5000 },
    { tanggal: "2026-12-01", jenis: "keluar", layanan: "umum", metode: "tunai", nominal: 250000 },
    { tanggal: "2026-12-02", jenis: "masuk", layanan: "lion", metode: "tunai", nominal: 30000 },
  ]);
  assert.deepEqual(r.total, { masuk: 50000, keluar: 250000 });
  assert.deepEqual(r.per["jnt qris"], { masuk: 20000, keluar: 0 });
  assert.deepEqual(r.per["umum tunai"], { masuk: 0, keluar: 250000 });
  assert.deepEqual(r.harian["2026-12-01"], { masuk: 20000, keluar: 250000 });
  assert.deepEqual(r.harian["2026-12-02"], { masuk: 30000, keluar: 0 });
});

test("rapikanResi", () => {
  assert.equal(rapikanResi("jy2249112244"), "JY2249112244");
  assert.equal(rapikanResi(" jy2249112244, 11LP1234567\n88lp7654321 "), "JY2249112244, 11LP1234567, 88LP7654321");
  assert.equal(rapikanResi("JY2249112244 jy2249112244"), "JY2249112244"); // dobel dibuang
  assert.equal(rapikanResi("  "), null);
  assert.throws(() => rapikanResi("JY-123"));
  assert.throws(() => rapikanResi("123"));
});

test("geserBulan", () => {
  assert.equal(geserBulan("2026-12", 1), "2027-01");
  assert.equal(geserBulan("2026-01", -1), "2025-12");
  assert.equal(geserBulan("2026-06", 0), "2026-06");
});
