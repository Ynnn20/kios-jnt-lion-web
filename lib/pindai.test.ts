import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaHarga, layananResi, pilihResi, resiBulanan, sudutFoto } from "./pindai.ts";

test("pilihResi: barcode dobel digabung, yang bukan resi dibuang", () => {
  assert.deepEqual(pilihResi(["1370222766", "1370222766", "https://jet.co.id"]), ["1370222766"]);
  assert.deepEqual(pilihResi(["11lp1796118925329", "ABC"]), ["11LP1796118925329"]);
  assert.equal(layananResi("JD0612536301"), "jnt");
  assert.equal(layananResi("88LP1796118925329"), "lion");
  assert.equal(layananResi("12345"), null);
});

test("bacaHarga J&T: IDR", () => {
  assert.deepEqual(bacaHarga("IDR 9.000\nSudah\nTOTAL BIAYA\nIDR 9.000", "jnt"), [9000]);
  assert.deepEqual(bacaHarga("lDR 1.250.000", "jnt"), [1250000]);
  assert.deepEqual(bacaHarga("IDR 9.000 TOTAL BIAYA IDR 8.000", "jnt"), [8000, 9000]); // beda → pilih sendiri
  assert.deepEqual(bacaHarga("IDR 9000000000", "jnt"), []);
  assert.deepEqual(bacaHarga("tidak ada", "jnt"), []);
});

test("bacaHarga Lion: total harus cocok dengan B. Kirim + B. Lainnya", () => {
  assert.deepEqual(bacaHarga("Total Biaya\n\nRp30.100\nB. Kirim :Rp21.500\nB. Lainnya :Rp8.550", "lion"), [30100]);
  // hasil baca asli yang salah karena nol bercoret
  assert.deepEqual(bacaHarga("Total Biaya\nRp36.100\nB. Kirim :Rp21 500\nB.Lalnnya  :Rpd. 558", "lion"), [30100]);
  assert.deepEqual(bacaHarga("Total Biaya\nRp30.108\nB. Kirim\n:Rp21.588\nB. Lainnya\n:Rpd 558", "lion"), [30100]);
  // total tidak terbaca → jangan ambil B. Kirim
  assert.deepEqual(bacaHarga("Total Biaya\nB. Kirim :Rp21.500\nB. Lainnya :Rp8.550", "lion"), []);
  assert.deepEqual(bacaHarga("B. Kirim :Rp21.500", "lion"), []);
  assert.deepEqual(bacaHarga("Total Biaya Rp31.100\nB. Kirim Rp21.500\nB. Lainnya Rp8.550", "lion"), []);
  assert.deepEqual(bacaHarga("Total Biaya Rp15.000\nB. Kirim Rp15.000\nB. Lainnya Rp0", "lion"), [15000, 15600, 15800]); // nol meragukan → sprinter memilih
});

test("sudutFoto: arah barcode terbanyak", () => {
  assert.equal(sudutFoto([2, 91, 3]), 2);
  assert.equal(sudutFoto([-179, 178, 90]), -179);
  assert.equal(sudutFoto([]), 0);
});

test("resiBulanan", () => {
  assert.ok(resiBulanan("0.33 KG\nBULANAN"));
  assert.ok(!resiBulanan("TUNAI"));
});
