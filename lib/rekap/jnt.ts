import ExcelJS from "exceljs";
import { angka, BULAN, geserHari, isi, keTanggal, keWaktu, kol, noKol, rupiah, sisi, teks, tglId, tglPendek, wajibKolom, warna, type Baris, type Tabel } from "./umum.ts";

// Port mode "harian" dari rekap_jnt.py (Project claude.ai "J&T & Lion Parcel Finance", versi 10 Des 2026).
// Aturan: semua resi di file kecuali VOID. Kategori dari Sumber Order: VIP / APP,JMS,YOYI / sisanya E-COM.
// VIP: CB = Harga Standar × CB VIP (layanan HBO: CB VIP HBO), Setor VIP = Harga Standar × (100% − CB) + asuransi
//      (Total Biaya − Biaya Kirim). APP/YOYI & JMS: CB = Biaya Kirim × tarif. E-COM: komisi tetap per resi.
// Angka tarif dari tabel Supabase tarif_rekap (halaman /tarif), bukan ditulis di kode.
// Tagihan ke J&T = Total Biaya resi PP_CASH (kategori APP/JMS/YOYI) dengan Tipe Pembayaran TUNAI.
export type Tarif = { cbVip: number; cbVipHbo: number; cbApp: number; cbJms: number; ecom: number };
// 0.35 → "35%", 0.125 → "12,5%"
export const persen = (x: number) => `${(Math.round(x * 10000) / 100).toString().replace(".", ",")}%`;
const SUMBER_CASH = new Set(["APP", "JMS", "YOYI"]);
const UANG = ["Harga Standar", "Biaya Kirim", "Biaya Asuransi", "Biaya Lainnya", "Total Biaya", "Biaya COD"];
const WAKTU = ["Waktu Input", "Tanggal Pengiriman", "Waktu Upload TTD"];

export type Resi = {
  b: Baris;
  kat: "VIP" | "CASH" | "E-COM";
  so: string;
  met: string;
  bayar: "" | "TUNAI" | "NON-TUNAI";
  bk: number;
  hs: number; // Harga Standar
  tag: number;
  layanan: string; // Jenis Layanan, mis. HBO
  tgl: string; // tanggal pengiriman YYYY-MM-DD
};
export type DataJnt = { kolom: string[]; resi: Resi[]; ktag: string; adaTunai: boolean; tarif: Tarif };

export function siapkanJnt(t: Tabel, tarif: Tarif, tunai?: Set<string>): DataJnt {
  wajibKolom(t, ["No. Waybill", "Metode Pembayaran", "Harga Standar", "Biaya Kirim", "Sumber Order", "Jenis Layanan", "Apakah VOID", "Tanggal Pengiriman"], "ekspor waybill J&T (JMS)");
  const ktag = t.kolom.includes("Total Biaya") ? "Total Biaya" : "Biaya Kirim";
  const resi = t.baris
    .filter((b) => teks(b["No. Waybill"]) && teks(b["Apakah VOID"]).toLowerCase() !== "void")
    .map((b): Resi => {
      const no = teks(b["No. Waybill"]);
      const so = teks(b["Sumber Order"]).toUpperCase();
      const met = teks(b["Metode Pembayaran"]);
      const bayar = !tunai ? "" : tunai.has(no) ? "TUNAI" : met === "PP_CASH" ? "NON-TUNAI" : "";
      return {
        b: { ...b, "No. Waybill": no },
        kat: so === "VIP" ? "VIP" : SUMBER_CASH.has(so) ? "CASH" : "E-COM",
        so,
        met,
        bayar,
        bk: angka(b["Biaya Kirim"]),
        hs: angka(b["Harga Standar"]),
        tag: angka(b[ktag]),
        layanan: teks(b["Jenis Layanan"]).toUpperCase(),
        tgl: teks(b["Tanggal Pengiriman"]).slice(0, 10),
      };
    })
    .sort((x, y) => (x.tgl + teks(x.b["Waktu Input"])).localeCompare(y.tgl + teks(y.b["Waktu Input"])));
  const kolom = tunai ? [...t.kolom.slice(0, t.kolom.indexOf("Metode Pembayaran") + 1), "Pembayaran", ...t.kolom.slice(t.kolom.indexOf("Metode Pembayaran") + 1)] : t.kolom;
  return { kolom, resi, ktag, adaTunai: !!tunai, tarif };
}

// Tanggal rekap = tanggal Waktu Input yang paling banyak (file JMS = resi yang diinput hari itu).
export function tanggalJnt(d: DataJnt) {
  const n = new Map<string, number>();
  for (const r of d.resi) {
    const t = teks(r.b["Waktu Input"]).slice(0, 10) || r.tgl;
    n.set(t, (n.get(t) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

const cbResi = (r: Resi, t: Tarif) => r.bk * (r.so === "JMS" ? t.cbJms : t.cbApp);
const diskonVip = (r: Resi, t: Tarif) => (r.layanan === "HBO" ? t.cbVipHbo : t.cbVip);
// shortcut: Total Biaya − Biaya Kirim = asuransi + biaya lainnya (sama dengan skrip Python); pakai kolom Biaya Asuransi kalau perlu persis.
const setorVipResi = (r: Resi, t: Tarif) => r.hs * (1 - diskonVip(r, t)) + r.tag - r.bk;
const jumlah = (rs: Resi[], f: (r: Resi) => number) => rs.reduce((s, r) => s + f(r), 0);

export function angkaJnt(d: DataJnt) {
  const v = d.resi.filter((r) => r.kat === "VIP");
  const c = d.resi.filter((r) => r.kat === "CASH");
  const e = d.resi.filter((r) => r.kat === "E-COM");
  const pp = c.filter((r) => r.met === "PP_CASH" && (!d.adaTunai || r.bayar === "TUNAI"));
  const ppn = d.adaTunai ? c.filter((r) => r.met === "PP_CASH" && r.bayar !== "TUNAI") : null;
  const cc = c.filter((r) => r.met === "CC_CASH");
  const t = d.tarif;
  const cb = (r: Resi) => cbResi(r, t);
  const cbVip = jumlah(v, (r) => r.hs * diskonVip(r, t));
  const cbCash = jumlah(c, cb);
  const cbEcom = e.length * t.ecom;
  return {
    nv: v.length, nc: c.length, ne: e.length, cbVip, cbCash, cbEcom, total: cbVip + cbCash + cbEcom,
    nPp: pp.length, tagihan: jumlah(pp, (r) => r.tag), untungPp: jumlah(pp, cb),
    nCc: cc.length, untungCc: jumlah(cc, cb),
    nPpn: ppn?.length ?? null, untungPpn: ppn ? jumlah(ppn, cb) : null,
    tagihanVip: jumlah(v, (r) => setorVipResi(r, t)),
  };
}

export type Tunggakan = { tunggakan: number; hari: number; sejak: string | null; setorTerakhir: string | null; vipBulan: number; vipLalu: number };

export function pesanJnt(d: DataJnt, tgl: string, t: Tunggakan) {
  const a = angkaJnt(d);
  const sejak = t.sejak ? ` (sejak ${tglPendek(t.sejak)})` : "";
  return [
    `*Rekap J&T – ${tglId(tgl)}*`,
    `Resi hari ini: ${d.resi.length} (VOID tidak dihitung)`,
    `*Pemasukan (CB): ${rupiah(a.total)}*`,
    `• VIP: ${a.nv} resi – ${rupiah(a.cbVip)}`,
    `• APP/JMS/YOYI: ${a.nc} resi – ${rupiah(a.cbCash)}`,
    `• E-COM: ${a.ne} resi – ${rupiah(a.cbEcom)}`,
    "",
    `Untung CC_CASH (bayar di tempat): ${a.nCc} resi – ${rupiah(a.untungCc)}`,
    ...(a.nPpn === null
      ? [`Untung PP_CASH (bayar di loket): ${a.nPp} resi – ${rupiah(a.untungPp)}`, `Tagihan ke J&T hari ini: ${rupiah(a.tagihan)} (${a.nPp} resi PP_CASH)`]
      : [
          `Untung PP_CASH tunai (bayar di loket): ${a.nPp} resi – ${rupiah(a.untungPp)}`,
          `Untung PP_CASH non-tunai (QRIS/e-wallet): ${a.nPpn} resi – ${rupiah(a.untungPpn!)}`,
          `Tagihan ke J&T hari ini: ${rupiah(a.tagihan)} (${a.nPp} resi PP_CASH tunai)`,
        ]),
    `Belum disetor sebelumnya${sejak}: ${rupiah(t.tunggakan)}`,
    `*Total belum disetor: ${rupiah(a.tagihan + t.tunggakan)}*`,
    "",
    `Setor VIP hari ini: ${rupiah(a.tagihanVip)} (${a.nv} resi, ${persen(1 - d.tarif.cbVip)} harga standar + asuransi)`,
    `Setor VIP ${BULAN[keTanggal(tgl).getUTCMonth()]} sebelumnya: ${rupiah(t.vipBulan)}`,
    ...(t.vipLalu ? [`Sisa setor VIP bulan lalu: ${rupiah(t.vipLalu)}`] : []),
    `*Total Setor VIP belum disetor: ${rupiah(a.tagihanVip + t.vipBulan + t.vipLalu)}*`,
  ].join("\n");
}

function namaDp(d: DataJnt) {
  for (const k of ["DP Outgoing", "Diinput oleh DP"]) {
    const n = new Map<string, number>();
    for (const r of d.resi) if (teks(r.b[k])) n.set(teks(r.b[k]), (n.get(teks(r.b[k])) ?? 0) + 1);
    const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    if (top) return top[0];
  }
  return "CP_CEGER";
}

// ---------------------------------------------------------------- Excel (tata letak sama dengan rekap_jnt.py)
const FONT = "Arial";
const RED = "B71C1C", GREEN = "1B5E20", GREEN_SOFT = "E8F5E9", ORANGE = "E65100", ORANGE_SOFT = "FFF3E0";
const GREY = "424242", GREY_SOFT = "F5F5F5", BAND = "FAFAFA", LINE = "E0E0E0";
const RP = '"Rp"#,##0;-"Rp"#,##0;"–"';
const NUM = '#,##0;-#,##0;"–"';
const P = "PENGATURAN!";
const R_TAGVIP = P + "$C$5", R_CBVIP = P + "$C$6", R_CBCASH = P + "$C$7", R_ECOM = P + "$C$8", R_CBJMS = P + "$C$9", R_CBHBO = P + "$C$10";

type Sel = ExcelJS.Cell;
const f = (size = 10, bold = false, color = "212121", italic = false): Partial<ExcelJS.Font> => ({ name: FONT, size, bold, color: warna(color), italic });
// Nilai yang diawali "=" ditulis sebagai rumus (seperti openpyxl).
const tulis = (c: Sel, v: unknown) => {
  c.value = typeof v === "string" && v.startsWith("=") ? { formula: v.slice(1) } : (v as ExcelJS.CellValue);
  return c;
};
const gabung = (ws: ExcelJS.Worksheet, rng: string) => {
  const [a, b] = rng.split(":");
  if (a !== b) ws.mergeCells(rng);
};

function titleBlock(ws: ExcelJS.Worksheet, c1: string, c2: string, title: string, subtitle: string) {
  for (const [row, text, size, bold, h] of [[2, title, 18, true, 38], [3, subtitle, 11, false, 22]] as const) {
    for (let col = noKol(c1); col <= noKol(c2); col++) ws.getCell(row, col).fill = isi(RED);
    gabung(ws, `${c1}${row}:${c2}${row}`);
    const c = ws.getCell(`${c1}${row}`);
    c.value = text;
    c.font = f(size, bold, "FFFFFF");
    c.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    ws.getRow(row).height = h;
  }
}

function card(ws: ExcelJS.Worksheet, c1: string, c2: string, row: number, label: string, formula: string, fmt: string, color: string, soft: string, note: string) {
  for (let r = row; r < row + 4; r++)
    for (let col = noKol(c1); col <= noKol(c2); col++) {
      const cell = ws.getCell(r, col);
      cell.fill = isi(soft);
      if (col === noKol(c1)) cell.border = { left: sisi(color, "thick") };
    }
  gabung(ws, `${c1}${row}:${c2}${row}`);
  gabung(ws, `${c1}${row + 1}:${c2}${row + 2}`);
  gabung(ws, `${c1}${row + 3}:${c2}${row + 3}`);
  const lab = ws.getCell(`${c1}${row}`);
  lab.value = label;
  lab.font = f(9, true, color);
  lab.alignment = { horizontal: "left", vertical: "bottom", indent: 1 };
  const val = tulis(ws.getCell(`${c1}${row + 1}`), formula);
  val.font = f(20, true, color);
  val.numFmt = fmt;
  val.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  const nc = ws.getCell(`${c1}${row + 3}`);
  nc.value = note;
  nc.font = f(9, false, "616161", true);
  nc.alignment = { horizontal: "left", vertical: "top", indent: 1 };
}

function section(ws: ExcelJS.Worksheet, c1: string, c2: string, row: number, text: string) {
  for (let col = noKol(c1); col <= noKol(c2); col++) ws.getCell(row, col).border = { bottom: sisi(RED, "medium") };
  gabung(ws, `${c1}${row}:${c2}${row}`);
  const c = ws.getCell(`${c1}${row}`);
  c.value = text;
  c.font = f(12, true, RED);
  c.alignment = { vertical: "bottom" };
  ws.getRow(row).height = 24;
}

function headerRow(ws: ExcelJS.Worksheet, row: number, first: number, heads: string[], color = GREY) {
  heads.forEach((h, i) => {
    const c = ws.getCell(row, first + i);
    c.value = h;
    c.font = f(10, true, "FFFFFF");
    c.fill = isi(color);
    c.alignment = { horizontal: i ? "center" : "left", vertical: "middle", wrapText: true, indent: i ? 0 : 1 };
  });
  ws.getRow(row).height = 30;
}

function bodyCell(c: Sel, o: { fmt?: string | null; bold?: boolean; color?: string; band?: boolean; left?: boolean } = {}) {
  c.font = f(10, !!o.bold, o.color ?? "212121");
  c.border = { bottom: sisi(LINE) };
  if (o.fmt) c.numFmt = o.fmt;
  if (o.band) c.fill = isi(BAND);
  c.alignment = { horizontal: o.left ? "left" : "right", vertical: "middle", indent: o.left ? 1 : 0 };
  return c;
}

function totalCells(ws: ExcelJS.Worksheet, row: number, first: number, last: number, color = GREY) {
  for (let col = first; col <= last; col++) {
    const c = ws.getCell(row, col);
    c.font = f(11, true, color);
    c.fill = isi(GREY_SOFT);
    c.border = { top: sisi(color, "medium"), bottom: sisi(color, "medium") };
    c.alignment = { horizontal: col === first ? "left" : "right", vertical: "middle", indent: col === first ? 1 : 0 };
  }
  ws.getRow(row).height = 24;
}

function dataSheet(ws: ExcelJS.Worksheet, rows: Resi[], kolom: string[], extra: [string, (L: Record<string, string>, r: number) => string][]) {
  const ins = kolom.indexOf("Biaya Kirim") + 1;
  const namaExtra = extra.map(([h]) => h);
  const headers = [...kolom.slice(0, ins), ...namaExtra, ...kolom.slice(ins), "TGL"];
  const L = Object.fromEntries(headers.map((h, i) => [h, kol(i + 1)]));
  const uang = new Set([...UANG, ...namaExtra]);
  ws.addRow(headers);
  rows.forEach((r, i) => {
    const vals = headers.map((h) => {
      if (h === "TGL") return keTanggal(r.tgl);
      if (namaExtra.includes(h)) return { formula: extra.find(([n]) => n === h)![1](L, i + 2) };
      if (h === "Pembayaran") return r.bayar || null;
      if (WAKTU.includes(h)) return keWaktu(r.b[h]);
      if (UANG.includes(h)) return angka(r.b[h]);
      const v = r.b[h];
      return v === "" ? null : v ?? null;
    });
    ws.addRow(vals);
  });
  const n = rows.length;
  headers.forEach((h, i) => {
    const c = i + 1;
    const isExtra = namaExtra.includes(h);
    const hc = ws.getCell(1, c);
    hc.font = f(10, true, "FFFFFF");
    hc.fill = isi(isExtra ? GREEN : RED);
    hc.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    const fmt = uang.has(h) ? NUM : WAKTU.includes(h) ? "dd-mm-yyyy hh:mm" : h === "TGL" ? "dd-mm-yyyy" : null;
    for (let r = 2; r <= n + 1; r++) {
      const cell = ws.getCell(r, c);
      cell.font = f(10, isExtra, isExtra ? GREEN : "212121");
      if (fmt) cell.numFmt = fmt;
      if (isExtra) cell.fill = isi(GREEN_SOFT);
    }
    ws.getColumn(c).width = WAKTU.includes(h) ? 16 : uang.has(h) ? 13 : Math.min(Math.max(h.length + 2, 10), 22);
  });
  ws.getRow(1).height = 30;
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];
  if (n) ws.autoFilter = `A1:${kol(headers.length)}${n + 1}`;
  return { L, n };
}

function addFooter(ws: ExcelJS.Worksheet, n: number, labelCol: string, valueCol: string, rows: [string, string][]) {
  let r = n + 3;
  let last = r;
  for (const [lab, formula] of rows) {
    const a = ws.getCell(`${labelCol}${r}`);
    const b = tulis(ws.getCell(`${valueCol}${r}`), formula);
    a.value = lab;
    a.font = b.font = f(11, true, "FFFFFF");
    a.fill = b.fill = isi(GREEN);
    b.numFmt = NUM;
    a.alignment = { horizontal: "right" };
    last = r++;
  }
  return last;
}

export async function excelJnt(d: DataJnt, tgl: string, t: Tunggakan, namaFile: string) {
  const a = angkaJnt(d);
  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true; // rumus langsung dihitung saat dibuka
  const ws = wb.addWorksheet("REKAP", { properties: { tabColor: warna(RED) }, views: [{ showGridLines: false }] });
  const sm = wb.addWorksheet("SUMMARY", { properties: { tabColor: warna(GREY) }, views: [{ showGridLines: false }] });
  const st = wb.addWorksheet("PENGATURAN", { properties: { tabColor: warna("FBC02D") }, views: [{ showGridLines: false }] });
  const vipWs = wb.addWorksheet("VIP", { properties: { tabColor: warna("6A1B9A") } });
  const cashWs = wb.addWorksheet("APP, JMS, YOYI", { properties: { tabColor: warna("1565C0") } });
  const ecomWs = wb.addWorksheet("E-COM", { properties: { tabColor: warna("00838F") } });
  const tunai = d.adaTunai;
  const tf = d.tarif;

  // ---- PENGATURAN ----
  for (const [k, w] of Object.entries({ A: 2, B: 30, C: 14, D: 56 })) st.getColumn(k).width = w;
  titleBlock(st, "B", "D", "Pengaturan Tarif", "Ubah angka di kolom kuning bila tarif dari J&T berubah");
  headerRow(st, 4, 2, ["Komponen", "Nilai", "Keterangan"]);
  const settings: [string, number | string, string, string][] = [
    ["Setor VIP (dari harga standar)", "=1-C6", "0%", "Setor VIP = Harga Standar × nilai ini + asuransi (otomatis 100% − CB VIP)"],
    ["CB VIP (diskon VIP)", tf.cbVip, "0%", "CB VIP = Harga Standar × nilai ini"],
    ["CB APP, YOYI", tf.cbApp, "0%", "CB = Biaya Kirim × nilai ini"],
    ["Komisi E-COM per resi", tf.ecom, '"Rp"#,##0', "Komisi tetap per resi marketplace"],
    ["CB JMS", tf.cbJms, "0%", "CB JMS = Biaya Kirim × nilai ini"],
    ["CB VIP layanan HBO", tf.cbVipHbo, "0%", "Resi HBO: CB = Harga Standar × nilai ini, setor = 100% − nilai ini"],
  ];
  settings.forEach(([lab, val, fmt, note], i) => {
    const r = 5 + i;
    tulis(bodyCell(st.getCell(r, 2), { left: true }), lab);
    const b = tulis(bodyCell(st.getCell(r, 3), { fmt, bold: true, color: "0D47A1" }), val);
    b.fill = isi("FFF9C4");
    tulis(bodyCell(st.getCell(r, 4), { left: true, color: "616161" }), note);
    st.getRow(r).height = 22;
  });
  [
    "Aturan hitung (sesuai CONTOH REKAP):",
    "•  Semua resi yang diinput hari itu dihitung, kecuali VOID.",
    `•  VIP = Sumber Order VIP.  APP, JMS, YOYI = resi loket (CB APP/YOYI ${persen(tf.cbApp)}, JMS ${persen(tf.cbJms)}).  E-COM = semua marketplace.`,
    tunai
      ? `•  Tagihan ke J&T = ${d.ktag} resi PP_CASH dengan Tipe Pembayaran TUNAI (sama dengan tagihan penagih).`
      : `•  Tagihan ke J&T = ${d.ktag} resi PP_CASH (sama dengan tagihan penagih).`,
    `•  Setor VIP = ${persen(1 - tf.cbVip)} harga standar + asuransi (HBO ${persen(1 - tf.cbVipHbo)}), CB VIP = diskon ${persen(tf.cbVip)} (HBO ${persen(tf.cbVipHbo)}); dihitung per bulan.`,
    "•  Tarif diambil dari menu Tarif di web (tabel tarif_rekap).",
    `•  Sumber data: ${namaFile}`,
  ].forEach((line, i) => {
    const c = st.getCell(12 + i, 2);
    c.value = line;
    c.font = f(10, line.endsWith(":"), "424242");
  });

  // ---- data sheets ----
  const hbo = (L: Record<string, string>, r: number) => `UPPER(TRIM(${L["Jenis Layanan"]}${r}))="HBO"`;
  const v = dataSheet(vipWs, d.resi.filter((r) => r.kat === "VIP"), d.kolom, [
    ["Setor VIP", (L, r) => `${L["Harga Standar"]}${r}*IF(${hbo(L, r)},1-${R_CBHBO},${R_TAGVIP})+${L[d.ktag]}${r}-${L["Biaya Kirim"]}${r}`],
    ["CB", (L, r) => `${L["Harga Standar"]}${r}*IF(${hbo(L, r)},${R_CBHBO},${R_CBVIP})`],
  ]);
  const c = dataSheet(cashWs, d.resi.filter((r) => r.kat === "CASH"), d.kolom, [
    ["CB", (L, r) => `${L["Biaya Kirim"]}${r}*IF(UPPER(TRIM(${L["Sumber Order"]}${r}))="JMS",${R_CBJMS},${R_CBCASH})`],
  ]);
  const e = dataSheet(ecomWs, d.resi.filter((r) => r.kat === "E-COM"), d.kolom, [["KOMISI", () => R_ECOM]]);

  const vd = v.L["Setor VIP"], vcbL = v.L["CB"];
  const vcb = addFooter(vipWs, v.n, v.L["Metode Pembayaran"], vd, [
    ["SETOR VIP", `=SUM(${vd}2:${vd}${v.n + 1})`],
    ["CB", `=SUM(${vcbL}2:${vcbL}${v.n + 1})`],
  ]);
  const cbk = c.L["Biaya Kirim"], ccbL = c.L["CB"];
  const ccb = addFooter(cashWs, c.n, c.L["Metode Pembayaran"], ccbL, [
    ["TOTAL", `=SUM(${cbk}2:${cbk}${c.n + 1})`],
    ["CB", `=SUM(${ccbL}2:${ccbL}${c.n + 1})`],
  ]);
  const ek = e.L["KOMISI"];
  const ecb = addFooter(ecomWs, e.n, e.L["Metode Pembayaran"], ek, [["TOTAL", `=SUM(${ek}2:${ek}${e.n + 1})`]]);

  const rng = (nama: string, L: Record<string, string>, n: number, col: string) => `'${nama}'!$${L[col]}$2:$${L[col]}$${Math.max(n, 1) + 1}`;
  const R = {
    vT: rng("VIP", v.L, v.n, "TGL"), cT: rng("APP, JMS, YOYI", c.L, c.n, "TGL"), eT: rng("E-COM", e.L, e.n, "TGL"),
    vB: rng("VIP", v.L, v.n, "Biaya Kirim"), cB: rng("APP, JMS, YOYI", c.L, c.n, "Biaya Kirim"),
    cCB: rng("APP, JMS, YOYI", c.L, c.n, "CB"), cTag: rng("APP, JMS, YOYI", c.L, c.n, d.ktag),
    cMet: rng("APP, JMS, YOYI", c.L, c.n, "Metode Pembayaran"), cPay: tunai ? rng("APP, JMS, YOYI", c.L, c.n, "Pembayaran") : "",
    sumVip: `=VIP!${vd}${vcb}`, sumSetorVip: `=VIP!${vd}${vcb - 1}`, sumCash: `='APP, JMS, YOYI'!${ccbL}${ccb}`, sumEcom: `='E-COM'!${ek}${ecb}`,
  };

  // ---- REKAP (build_daily, mode harian) ----
  ws.getColumn("A").width = 2;
  for (const [k, w] of Object.entries({ B: 30, C: 12, D: 16, E: 16, F: 18, G: 2 })) ws.getColumn(k).width = w;
  titleBlock(ws, "B", "F", "Rekap Harian J&T", `${tglId(tgl)}   ·   ${namaDp(d)}`);
  ws.getRow(4).height = 10;
  const barisTagihan: [string, string, string | null, boolean][] = tunai
    ? [
        ["Resi PP_CASH tunai (bayar di loket)", "PP_CASH", "TUNAI", true],
        ["Resi PP_CASH non-tunai (QRIS/e-wallet)", "PP_CASH", "NON-TUNAI", false],
        ["Resi CC_CASH (bayar di tempat)", "CC_CASH", null, false],
      ]
    : [
        ["Resi PP_CASH (bayar di loket)", "PP_CASH", null, true],
        ["Resi CC_CASH (bayar di tempat)", "CC_CASH", null, false],
      ];
  const rt = 18 + barisTagihan.length;
  const o = rt - 20;

  card(ws, "B", "B", 5, "TOTAL PEMASUKAN (CB)", "=F14", RP, GREEN, GREEN_SOFT, "Komisi untuk kita");
  card(ws, "C", "D", 5, "TOTAL BELUM DISETOR", `=F${25 + o}`, RP, ORANGE, ORANGE_SOFT, "");
  tulis(ws.getCell("C8"), `="Tagihan hari ini "&TEXT(F${rt},"#,##0")`);
  card(ws, "E", "F", 5, "TOTAL RESI", "=C14", '#,##0" resi"', GREY, GREY_SOFT, "Tidak termasuk VOID");
  ws.getRow(6).height = ws.getRow(7).height = 20;

  section(ws, "B", "F", 9, "Rincian Pemasukan");
  headerRow(ws, 10, 2, ["Kategori", "Resi", "Ongkir", "Tarif", "Pemasukan"]);
  const rows: (string | null)[][] = [
    ["VIP", `=COUNT(${R.vT})`, `=SUM(${R.vB})`, `=TEXT(${R_CBVIP},"0%")&" · HBO "&TEXT(${R_CBHBO},"0%")`, R.sumVip],
    ["APP, JMS, YOYI", `=COUNT(${R.cT})`, `=SUM(${R.cB})`, `=TEXT(${R_CBCASH},"0%")&" · JMS "&TEXT(${R_CBJMS},"0%")`, R.sumCash],
    ["E-COM (marketplace)", `=COUNT(${R.eT})`, null, `="Rp"&TEXT(${R_ECOM},"#,##0")&" / resi"`, R.sumEcom],
  ];
  rows.forEach((vals, i) => {
    const r = 11 + i;
    vals.forEach((val, j) => {
      const cell = tulis(ws.getCell(r, 2 + j), val);
      bodyCell(cell, { fmt: [null, NUM, RP, null, RP][j], band: i % 2 === 1, left: j === 0, bold: j === 4, color: j === 4 ? GREEN : j === 3 ? "757575" : "212121" });
      if (j === 3) cell.alignment = { horizontal: "center", vertical: "middle" };
    });
    ws.getRow(r).height = 22;
  });
  ws.getCell(14, 2).value = "TOTAL PEMASUKAN";
  tulis(ws.getCell(14, 3), "=SUM(C11:C13)");
  tulis(ws.getCell(14, 6), "=SUM(F11:F13)");
  totalCells(ws, 14, 2, 6, GREEN);
  ws.getCell(14, 3).numFmt = NUM;
  ws.getCell(14, 6).numFmt = RP;

  section(ws, "B", "F", 16, "Rincian Tagihan");
  headerRow(ws, 17, 2, ["Keterangan", "Resi", "Biaya Kirim", "Untung", `Tagihan (${d.ktag})`]);
  barisTagihan.forEach(([lab, kode, bayar, ditagih], i) => {
    const r = 18 + i;
    const syarat = `${R.cMet},"${kode}"` + (bayar ? `,${R.cPay},"${bayar}"` : "");
    const vals = [lab, `=COUNTIFS(${syarat})`, `=SUMIFS(${R.cB},${syarat})`, `=SUMIFS(${R.cCB},${syarat})`, ditagih ? `=SUMIFS(${R.cTag},${syarat})` : 0];
    vals.forEach((val, j) =>
      bodyCell(tulis(ws.getCell(r, 2 + j), val), { fmt: [null, NUM, RP, RP, RP][j], left: j === 0, bold: j >= 3, color: j === 4 ? ORANGE : j === 3 ? GREEN : "212121", band: i % 2 === 1 }),
    );
    ws.getRow(r).height = 22;
  });
  ws.getCell(rt, 2).value = "TOTAL TAGIHAN";
  for (const col of [3, 4, 5, 6]) tulis(ws.getCell(rt, col), `=SUM(${kol(col)}18:${kol(col)}${rt - 1})`);
  totalCells(ws, rt, 2, 6, ORANGE);
  ws.getCell(rt, 3).numFmt = NUM;
  for (const col of [4, 5, 6]) ws.getCell(rt, col).numFmt = RP;
  ws.getCell(rt, 5).font = f(11, true, GREEN);
  ws.getCell(rt, 4).font = ws.getCell(rt, 3).font = f(11, true, "212121");

  // Tagihan belum disetor
  section(ws, "B", "F", 22 + o, "Tagihan Belum Disetor");
  const kemarin = geserHari(tgl, -1);
  const ket = t.sejak ? `Belum disetor dari hari sebelumnya (${tglPendek(t.sejak)} – ${tglPendek(kemarin)}, ${t.hari} hari)` : "Belum disetor dari hari sebelumnya";
  ([["Tagihan hari ini", `=F${rt}`, ORANGE], [ket, t.tunggakan, "0D47A1"]] as const).forEach(([lab, val, col], i) => {
    const r = 23 + o + i;
    tulis(bodyCell(ws.getCell(r, 2), { left: true, band: i % 2 === 1 }), lab);
    for (let cc = 3; cc <= 5; cc++) bodyCell(ws.getCell(r, cc), { band: i % 2 === 1 });
    bodyCell(tulis(ws.getCell(r, 6), val), { fmt: RP, bold: true, color: col, band: i % 2 === 1 });
    ws.getRow(r).height = 22;
  });
  ws.getCell(24 + o, 6).note = "Total tagihan PP_CASH hari-hari sebelumnya dikurangi semua setoran PP_CASH (Supabase: tabel jnt_setoran & fungsi jnt_tunggakan).";
  ws.getCell(25 + o, 2).value = "TOTAL BELUM DISETOR";
  tulis(ws.getCell(25 + o, 6), `=F${23 + o}+F${24 + o}`);
  totalCells(ws, 25 + o, 2, 6, ORANGE);
  ws.getCell(25 + o, 6).numFmt = RP;
  const ketSetor = ws.getCell(26 + o, 2);
  ketSetor.value = (t.setorTerakhir ? "Setor PP_CASH terakhir: " + tglId(t.setorTerakhir) : "Belum ada setoran tercatat.") + "  Catat di menu Setor kalau sudah setor.";
  ketSetor.font = f(9, false, "616161", true);

  const bln = BULAN[keTanggal(tgl).getUTCMonth()];
  section(ws, "B", "F", 28 + o, `Setor VIP – ${bln} ${tgl.slice(0, 4)} (dihitung per bulan)`);
  headerRow(ws, 29 + o, 2, ["Keterangan", "Resi", "Ongkir", "", "Setor VIP"]);
  const rowsV: [string, string | null, string | null, string | number, string][] = [
    [`VIP hari ini (${persen(1 - tf.cbVip)} harga standar + asuransi)`, `=COUNT(${R.vT})`, `=SUM(${R.vB})`, R.sumSetorVip, ORANGE],
    [`Belum disetor bulan ini sebelum hari ini (1 ${bln.slice(0, 3)} – ${tglPendek(kemarin)})`, null, null, t.vipBulan, "0D47A1"],
    ...(t.vipLalu ? [["Sisa setor VIP bulan sebelumnya", null, null, t.vipLalu, "0D47A1"] as [string, null, null, number, string]] : []),
  ];
  const v0 = 30 + o;
  rowsV.forEach(([lab, n_, o_, val, col], i) => {
    const r = v0 + i;
    const band = i % 2 === 1;
    tulis(bodyCell(ws.getCell(r, 2), { left: true, band }), lab);
    bodyCell(tulis(ws.getCell(r, 3), n_), { fmt: NUM, band });
    bodyCell(tulis(ws.getCell(r, 4), o_), { fmt: RP, band });
    bodyCell(ws.getCell(r, 5), { band });
    bodyCell(tulis(ws.getCell(r, 6), val), { fmt: RP, bold: true, color: col, band });
    ws.getRow(r).height = 22;
  });
  const rv = v0 + rowsV.length;
  ws.getCell(rv, 2).value = "TOTAL SETOR VIP BELUM DISETOR";
  tulis(ws.getCell(rv, 6), `=SUM(F${v0}:F${rv - 1})`);
  totalCells(ws, rv, 2, 6, ORANGE);
  ws.getCell(rv, 6).numFmt = RP;
  const ketVip = ws.getCell(rv + 1, 2);
  ketVip.value = "Disetor ke tempat setor VIP (beda dengan setoran PP_CASH).  Catat di menu Setor kalau sudah setor.";
  ketVip.font = f(9, false, "616161", true);
  const akhir = rv + 3;
  const catatan: [number, string][] = [
    ...(tunai ? [[akhir - 1, `Tagihan ke J&T = ${d.ktag} resi PP_CASH dengan Tipe Pembayaran TUNAI. PP_CASH non-tunai (QRIS/e-wallet) sudah dibayar langsung ke J&T, tidak ditagih.`] as [number, string]] : []),
    [akhir, `Untung = Biaya Kirim × tarif CB (APP/YOYI ${persen(tf.cbApp)}, JMS ${persen(tf.cbJms)}). CC_CASH dibayar penerima, tidak ditagih ke loket. CB VIP = ${persen(tf.cbVip)} harga standar (HBO ${persen(tf.cbVipHbo)}), setor VIP = sisanya + asuransi.`],
    [akhir + 1, "Semua resi yang diinput hari ini, kecuali VOID. Tarif bisa diubah di sheet PENGATURAN."],
    [akhir + 2, `Sumber data: ${namaFile}  ·  rekap manual dari web`],
  ];
  for (const [r, txt] of catatan) {
    ws.getCell(r, 2).value = txt;
    ws.getCell(r, 2).font = f(9, false, "9E9E9E", true);
  }
  ws.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1, printArea: `A1:G${akhir + 2}` };

  // ---- SUMMARY ----
  ([["VIP", R.sumVip], ["APP, JMS, YOYI", R.sumCash], ["E-COM", R.sumEcom], ["TOTAL", "=SUM(B1:B3)"]] as const).forEach(([lab, val], i) => {
    tulis(bodyCell(sm.getCell(i + 1, 1), { left: true }), lab);
    bodyCell(tulis(sm.getCell(i + 1, 2), val), { fmt: RP });
    sm.getRow(i + 1).height = 22;
  });
  totalCells(sm, 4, 1, 2, GREEN);
  sm.getCell("B4").numFmt = RP;
  sm.getColumn("A").width = 20;
  sm.getColumn("B").width = 18;

  return { wb, angka: a };
}
