import { test } from "node:test";
import assert from "node:assert/strict";
import { isAuthorized } from "./auth.ts";

const basic = (s: string) => "Basic " + btoa(s);

test("isAuthorized", () => {
  assert.equal(isAuthorized(basic("kios:rahasia"), "kios", "rahasia"), true);
  assert.equal(isAuthorized(basic("kios:salah"), "kios", "rahasia"), false);
  assert.equal(isAuthorized(null, "kios", "rahasia"), false);
  assert.equal(isAuthorized(basic(":"), "", ""), false); // env kosong = tolak
});
