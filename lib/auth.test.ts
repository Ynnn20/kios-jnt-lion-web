import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaSesi, bolehBuka, buatSesi, cekLogin, LAMA_SESI_DETIK } from "./auth.ts";

const akun = [
  { peran: "owner" as const, user: "kios", pass: "bos" },
  { peran: "sprinter" as const, user: "sprinter", pass: "kios1" },
];

test("cekLogin", () => {
  assert.equal(cekLogin("kios", "bos", akun), "owner");
  assert.equal(cekLogin("sprinter", "kios1", akun), "sprinter");
  assert.equal(cekLogin("sprinter", "bos", akun), null);
  assert.equal(cekLogin("", "", akun), null);
  // env sprinter belum diisi: akun sprinter tidak bisa login
  assert.equal(cekLogin("", "", [akun[0], { peran: "sprinter" }]), null);
});

test("sesi", () => {
  const t = Date.UTC(2026, 11, 9);
  const s = buatSesi("sprinter", "rahasia", t);
  assert.equal(bacaSesi(s, "rahasia", t), "sprinter");
  assert.equal(bacaSesi(s, "rahasia-lain", t), null); // password/kunci diganti → sesi lama batal
  assert.equal(bacaSesi(s.replace("sprinter", "owner"), "rahasia", t), null); // dipalsukan
  assert.equal(bacaSesi(s, "rahasia", t + (LAMA_SESI_DETIK + 1) * 1000), null); // kadaluarsa
  assert.equal(bacaSesi(undefined, "rahasia", t), null);
  assert.equal(bacaSesi("sampah", "rahasia", t), null);
  assert.equal(bacaSesi(s, "", t), null);
  assert.throws(() => buatSesi("owner", ""));
});

test("bolehBuka", () => {
  assert.equal(bolehBuka("owner", "/setor"), true);
  assert.equal(bolehBuka("sprinter", "/beranda"), true);
  assert.equal(bolehBuka("sprinter", "/kas"), true);
  assert.equal(bolehBuka("sprinter", "/retur"), true);
  assert.equal(bolehBuka("sprinter", "/stok"), true);
  assert.equal(bolehBuka("sprinter", "/bagging/proses"), true);
  assert.equal(bolehBuka("sprinter", "/"), false);
  assert.equal(bolehBuka("sprinter", "/setor"), false);
  assert.equal(bolehBuka("sprinter", "/kas/riwayat"), false);
});
