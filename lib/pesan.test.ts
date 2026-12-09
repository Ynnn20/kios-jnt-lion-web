import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaJnt, bacaLion, dataGrafik } from "./pesan.ts";

test("bacaJnt: pemasukan & resi; rekap susulan tanpa angka = null", () => {
  assert.deepEqual(bacaJnt("*Rekap J&T – Rabu*\nResi hari ini: 117 (VOID tidak dihitung)\n*Pemasukan (CB): Rp311.220*\n"), { pemasukan: 311220, resi: 117 });
  assert.deepEqual(bacaJnt("Rekap J&T 2 Des 2026 (akun lama). Pemasukan CB tidak tersedia."), { pemasukan: null, resi: null });
});

test("bacaLion: komisi, STT, modal, topup", () => {
  const p = "STT aktif: 31 (cancel: 0)\nOmzet: Rp672.600\n*Komisi POS: Rp140.013*\n\nPindahkan ke Modal Lion: Rp532.588\nAkumulasi minggu ini (6 Des–9 Des): Rp1.408.848\n";
  assert.deepEqual(bacaLion(p + "Topup berikutnya: Sabtu, 12 Des"), { pemasukan: 140013, resi: 31, modal: 1408848, topup: "Sabtu, 12 Des" });
  assert.equal(bacaLion(p + "👉 *Hari ini jadwal topup Lion: Rp1.681.940*").topup, "hari itu juga");
});

test("dataGrafik: hari berurutan, hari tanpa rekap null", () => {
  const g = dataGrafik("2026-12-01", new Map([["2026-12-01", 5]]), new Map(), 2);
  assert.deepEqual(g, [{ tanggal: "2026-11-30", jnt: null, lion: null }, { tanggal: "2026-12-01", jnt: 5, lion: null }]);
});
