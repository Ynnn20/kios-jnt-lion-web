import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { bacaTabel, rupiah, type Tabel } from "./umum.ts";
import { angkaJnt, excelJnt, persen, pesanJnt, siapkanJnt, tanggalJnt, type Tarif } from "./jnt.ts";
import { excelLion, modalLion, pesanLion, siapkanLion, tanggalLion } from "./lion.ts";

const tabel = (kolom: string[], rows: (string | number)[][]): Tabel => ({
  kolom,
  baris: rows.map((r) => Object.fromEntries(kolom.map((k, i) => [k, r[i] ?? null]))),
});

test("rupiah: bulat .5 ke atas, titik ribuan", () => {
  assert.equal(rupiah(3187.5), "Rp3.188");
  assert.equal(rupiah(1374170), "Rp1.374.170");
  assert.equal(rupiah(0), "Rp0");
});

// Tarif yang tertulis di rekap_jnt.py versi 10 Des (contoh-rekap/), dipakai untuk tes kecocokan dengan skrip.
const TARIF_SKRIP: Tarif = { cbVip: 0.35, cbVipHbo: 0, cbApp: 0.25, cbJms: 0.15, ecom: 250 };
// Tarif baru 10 Des (isi awal tabel tarif_rekap): E-COM 350, VIP 35% (HBO 10%), JMS 25%, APP 25%.
const TARIF_BARU: Tarif = { cbVip: 0.35, cbVipHbo: 0.1, cbApp: 0.25, cbJms: 0.25, ecom: 350 };

test("persen", () => {
  assert.equal(persen(0.35), "35%");
  assert.equal(persen(1 - 0.35), "65%");
  assert.equal(persen(0.125), "12,5%");
});

const KOLOM_JNT = ["No. Waybill", "Waktu Input", "Tanggal Pengiriman", "Metode Pembayaran", "Harga Standar", "Biaya Kirim", "Total Biaya", "Sumber Order", "Jenis Layanan", "Apakah VOID"];

test("J&T tarif baru: HBO 10%, JMS 25%, E-COM Rp350", () => {
  const t = tabel(KOLOM_JNT, [
    ["A2", "2026-12-10 11:00:00", "2026-12-10 11:00:00", "PP_CASH", 20000, 20000, 20000, "JMS", "EZ", "Tidak Void"],
    ["V1", "2026-12-10 13:00:00", "2026-12-10 13:00:00", "PP_PM", 60000, 50000, 52000, "VIP", "EZ", "Tidak Void"],
    ["V2", "2026-12-10 13:30:00", "2026-12-10 13:30:00", "PP_PM", 30000, 30000, 30000, "VIP", "HBO", "Tidak Void"],
    ["E1", "2026-12-10 14:00:00", "2026-12-10 14:00:00", "PP_PM", 9000, 9000, 9000, "SHOPEE", "EZ", "Tidak Void"],
  ]);
  const d = siapkanJnt(t, TARIF_BARU);
  const a = angkaJnt(d);
  assert.equal(a.cbCash, 5000); // JMS 25%
  assert.equal(Math.round(a.cbVip), 21000 + 3000); // 35% × 60rb + HBO 10% × 30rb
  assert.equal(Math.round(a.tagihanVip), 39000 + 2000 + 27000); // 65% + asuransi + HBO 90%
  assert.equal(a.cbEcom, 350);
  assert.match(pesanJnt(d, "2026-12-10", { tunggakan: 0, hari: 0, sejak: null, setorTerakhir: null, vipBulan: 0, vipLalu: 0 }), /2 resi, 65% harga standar \+ asuransi/);
});

test("J&T: VOID dibuang, JMS 15%, tagihan hanya PP_CASH tunai kategori loket", () => {
  const t = tabel(KOLOM_JNT, [
    ["A1", "2026-12-09 10:00:00", "2026-12-09 10:00:00", "PP_CASH", 10000, 10000, 10500, "APP", "EZ", "Tidak Void"],
    ["A2", "2026-12-09 11:00:00", "2026-12-09 11:00:00", "PP_CASH", 20000, 20000, 20000, "JMS", "EZ", "Tidak Void"],
    ["A3", "2026-12-09 12:00:00", "2026-12-09 12:00:00", "CC_CASH", 8000, 8000, 8000, "APP", "EZ", "Tidak Void"],
    // VIP: Harga Standar 60rb, ongkir (setelah diskon) 50rb, asuransi 2rb
    ["V1", "2026-12-09 13:00:00", "2026-12-09 13:00:00", "PP_PM", 60000, 50000, 52000, "VIP", "EZ", "Tidak Void"],
    // VIP layanan HBO: tanpa diskon → CB 0, setor 100% harga standar
    ["V2", "2026-12-09 13:30:00", "2026-12-09 13:30:00", "PP_PM", 30000, 30000, 30000, "VIP", "hbo", "Tidak Void"],
    ["E1", "2026-12-09 14:00:00", "2026-12-09 14:00:00", "PP_PM", 9000, 9000, 9000, "SHOPEE", "EZ", "Tidak Void"],
    ["X1", "2026-12-09 15:00:00", "2026-12-09 15:00:00", "PP_CASH", 99999, 99999, 99999, "APP", "EZ", "VOID"],
  ]);
  const a = angkaJnt(siapkanJnt(t, TARIF_SKRIP, new Set(["A1"])));
  assert.equal(a.nc, 3);
  assert.equal(a.cbCash, 10000 * 0.25 + 20000 * 0.15 + 8000 * 0.25);
  assert.equal(Math.round(a.cbVip), 21000); // 60rb × 35%; HBO 0
  assert.equal(Math.round(a.tagihanVip), 39000 + 2000 + 30000); // 65% × 60rb + asuransi + HBO 100%
  assert.equal(a.cbEcom, 250);
  assert.equal(a.tagihan, 10500); // Total Biaya resi tunai A1 saja; A2 PP_CASH non-tunai
  assert.equal(a.nPpn, 1);
  // Tanpa daftar tunai: semua PP_CASH loket ditagih (perilaku skrip lama)
  assert.equal(angkaJnt(siapkanJnt(t, TARIF_SKRIP)).tagihan, 30500);
});

test("Lion: periode topup Minggu–Sabtu, hari Sabtu = jadwal topup", () => {
  const s = [{ stt: "11LP1", kategori: "REGULER", waktu: "2026-12-12 10:00:00", jenis: "", kota: "", produk: "", berat: 1, omzet: 10000, cod: 0, diskon: [2000, 0, 0, 0], status: "BKD", komisi: 2000 }];
  const m = modalLion(s, "2026-12-12", [{ tanggal: "2026-12-05", modal: 999 }, { tanggal: "2026-12-06", modal: 100 }]);
  assert.equal(m.mulai, "2026-12-06");
  assert.equal(m.total, 8100);
  assert.equal(m.hari, 2);
  assert.equal(m.jadwalTopup, true);
  assert.equal(modalLion(s, "2026-12-13", []).mulai, "2026-12-13"); // Minggu = awal periode baru
});

// Patokan: rekap otomatis 9 Des 2026 (teks WA di Supabase). File contoh tidak di-commit → tes dilewati kalau tidak ada.
// J&T: baris VIP & total CB memakai rumus VIP baru (10 Des 2026), dihitung terpisah dari baris Excel mentah;
// baris lain sama persis dengan teks rekap otomatis 9 Des (dibuat dengan rumus lama).
const MENTAH_JNT = "contoh-rekap/MENTAH_JNT_2026-12-09.xlsx";
const MENTAH_LION = "contoh-rekap/MENTAH_LION_2026-12-09.xlsx";

test("J&T 9 Des: teks WA sesuai rekap otomatis (VIP rumus baru)", { skip: !existsSync(MENTAH_JNT) }, async () => {
  const d = siapkanJnt(await bacaTabel(new Uint8Array(readFileSync(MENTAH_JNT)).buffer), TARIF_SKRIP, new Set(["JD0612536301"]));
  const tgl = tanggalJnt(d)!;
  assert.equal(tgl, "2026-12-09");
  const t = { tunggakan: 1351500, hari: 4, sejak: "2026-12-05", setorTerakhir: "2026-12-04", vipBulan: 104510, vipLalu: 4448360 };
  assert.equal(
    pesanJnt(d, tgl, t),
    `*Rekap J&T – Rabu, 9 Desember 2026*
Resi hari ini: 117 (VOID tidak dihitung)
*Pemasukan (CB): Rp327.715*
• VIP: 14 resi – Rp162.715
• APP/JMS/YOYI: 28 resi – Rp146.250
• E-COM: 75 resi – Rp18.750

Untung CC_CASH (bayar di tempat): 17 resi – Rp97.875
Untung PP_CASH tunai (bayar di loket): 1 resi – Rp5.550
Untung PP_CASH non-tunai (QRIS/e-wallet): 10 resi – Rp42.825
Tagihan ke J&T hari ini: Rp22.670 (1 resi PP_CASH tunai)
Belum disetor sebelumnya (sejak 5 Des): Rp1.351.500
*Total belum disetor: Rp1.374.170*

Setor VIP hari ini: Rp326.685 (14 resi, 65% harga standar + asuransi)
Setor VIP Desember sebelumnya: Rp104.510
Sisa setor VIP bulan lalu: Rp4.448.360
*Total Setor VIP belum disetor: Rp4.879.555*`,
  );
  // Excel hasil bisa dibuka lagi dan punya sheet yang sama dengan skrip Python
  const { wb } = await excelJnt(d, tgl, t, "MENTAH_JNT_2026-12-09.xlsx");
  const buka = new ExcelJS.Workbook();
  await buka.xlsx.load(await wb.xlsx.writeBuffer());
  assert.deepEqual(buka.worksheets.map((w) => w.name), ["REKAP", "SUMMARY", "PENGATURAN", "VIP", "APP, JMS, YOYI", "E-COM"]);
  assert.equal(buka.getWorksheet("VIP")!.rowCount, 14 + 1 + 3); // header + 14 resi + footer SETOR VIP/CB
});

test("Lion 9 Des: teks WA sama persis dengan rekap otomatis", { skip: !existsSync(MENTAH_LION) }, async () => {
  const s = siapkanLion(await bacaTabel(new Uint8Array(readFileSync(MENTAH_LION)).buffer));
  const tgl = tanggalLion(s)!;
  assert.equal(tgl, "2026-12-09");
  const m = modalLion(s, tgl, [{ tanggal: "2026-12-07", modal: 590848 }, { tanggal: "2026-12-08", modal: 285412 }]);
  assert.equal(
    pesanLion(s, m),
    `*Rekap Lion Parcel – Rabu, 9 Desember 2026*
STT aktif: 31 (cancel: 0)
Omzet: Rp672.600
*Komisi POS: Rp140.013*
• REGULER (11LP): 30 STT – Rp140.013
• APP/ECOM (88LP): 1 STT – Rp0

Pindahkan ke Modal Lion: Rp532.588
Akumulasi minggu ini (6 Des–9 Des): Rp1.408.848
Topup berikutnya: Sabtu, 12 Des`,
  );
  const buka = new ExcelJS.Workbook();
  await buka.xlsx.load(await excelLion(s, m).xlsx.writeBuffer());
  assert.deepEqual(buka.worksheets.map((w) => w.name), ["SUMMARY", "DATA"]);
});
