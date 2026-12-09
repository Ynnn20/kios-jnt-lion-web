import { test } from "node:test";
import assert from "node:assert/strict";
import { nomorWa, rapikanNomor } from "./retur.ts";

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
