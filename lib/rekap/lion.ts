import ExcelJS from "exceljs";
import { angka, geserHari, hariKe, isi, kol, keTanggal, keWaktu, rupiah, sisi, teks, tglId, tglPendek, wajibKolom, warna, HARI, type Tabel } from "./umum.ts";

// Port dari rekap_lion.py (Project claude.ai "J&T & Lion Parcel Finance").
// Komisi POS per STT = 4 kolom diskon POS. STT berstatus CNX tidak dihitung. Kategori dari awalan resi.
const KOLOM = ["Nomor STT", "Tanggal Booking", "Jenis Kiriman", "Kota Tujuan", "Nama Produk", "Berat Kena Biaya", "Total Biaya Kirim", "Total COD",
  "Diskon Booking POS", "Diskon Pickup POS", "Diskon Asuransi POS", "Diskon Forward Rate", "Status Terakhir"];
const KOMPONEN = ["Diskon Booking POS", "Diskon Pickup POS", "Diskon Asuransi POS", "Diskon Forward Rate"];
const KATEGORI: [string, string][] = [["11LP", "REGULER"], ["88LP", "APP/ECOM"]];
const LABEL: Record<string, string> = { REGULER: "REGULER (11LP)", "APP/ECOM": "APP/ECOM (88LP)" };
// Jadwal topup saldo Lion; periode topup = sehari setelah hari topup sebelumnya s.d. hari topup ini.
const HARI_TOPUP = "Sabtu";

export type Stt = {
  stt: string; kategori: string; waktu: string; jenis: string; kota: string; produk: string; berat: number;
  omzet: number; cod: number; diskon: number[]; status: string; komisi: number;
};

const kategori = (stt: string) => KATEGORI.find(([awal]) => stt.toUpperCase().startsWith(awal))?.[1] ?? "LAINNYA";

export function siapkanLion(t: Tabel): Stt[] {
  wajibKolom(t, KOLOM, "ekspor Lion Parcel (Genesis › Laporan STT › Detail biaya)");
  return t.baris
    .filter((b) => teks(b["Nomor STT"]))
    .map((b) => {
      const diskon = KOMPONEN.map((k) => angka(b[k]));
      const stt = teks(b["Nomor STT"]);
      return {
        stt, kategori: kategori(stt), waktu: teks(b["Tanggal Booking"]).slice(0, 19),
        jenis: teks(b["Jenis Kiriman"]), kota: teks(b["Kota Tujuan"]), produk: teks(b["Nama Produk"]),
        berat: angka(b["Berat Kena Biaya"]), omzet: angka(b["Total Biaya Kirim"]), cod: angka(b["Total COD"]),
        diskon, status: teks(b["Status Terakhir"]), komisi: diskon.reduce((s, x) => s + x, 0),
      };
    })
    .sort((a, b) => a.kategori.localeCompare(b.kategori) || a.waktu.localeCompare(b.waktu));
}

export const tanggalLion = (s: Stt[]) => s.map((x) => x.waktu.slice(0, 10)).filter(Boolean).sort()[0] ?? null;

export type Modal = { tgl: string; hariIni: number; mulai: string; akhir: string; hari: number; total: number; jadwalTopup: boolean };

// sebelumnya = modal terpakai hari-hari lain (dari rekap Lion tersimpan), menggantikan modal_lion.csv di PC kios.
export function modalLion(s: Stt[], tgl: string, sebelumnya: { tanggal: string; modal: number }[]): Modal {
  const aktif = s.filter((x) => x.status !== "CNX");
  const hariIni = aktif.reduce((t, x) => t + x.omzet - x.komisi, 0);
  const iTopup = HARI.indexOf(HARI_TOPUP);
  const mulai = geserHari(tgl, -(((hariKe(keTanggal(tgl)) - (iTopup + 1)) % 7) + 7) % 7);
  const periode = sebelumnya.filter((x) => x.tanggal >= mulai && x.tanggal < tgl);
  return {
    tgl, hariIni, mulai, akhir: geserHari(mulai, 6), hari: periode.length + 1,
    total: periode.reduce((t, x) => t + x.modal, 0) + hariIni,
    jadwalTopup: hariKe(keTanggal(tgl)) === iTopup,
  };
}

export function pesanLion(s: Stt[], m: Modal) {
  const aktif = s.filter((x) => x.status !== "CNX");
  const kats = [...KATEGORI.map(([, n]) => n), ...(aktif.some((x) => x.kategori === "LAINNYA") ? ["LAINNYA"] : [])];
  const jumlah = (xs: Stt[], f: (x: Stt) => number) => xs.reduce((t, x) => t + f(x), 0);
  return [
    `*Rekap Lion Parcel – ${tglId(m.tgl)}*`,
    `STT aktif: ${aktif.length} (cancel: ${s.length - aktif.length})`,
    `Omzet: ${rupiah(jumlah(aktif, (x) => x.omzet))}`,
    `*Komisi POS: ${rupiah(jumlah(aktif, (x) => x.komisi))}*`,
    ...kats.map((k) => {
      const sub = aktif.filter((x) => x.kategori === k);
      return `• ${LABEL[k] ?? k}: ${sub.length} STT – ${rupiah(jumlah(sub, (x) => x.komisi))}`;
    }),
    "",
    `Pindahkan ke Modal Lion: ${rupiah(m.hariIni)}`,
    `Akumulasi minggu ini (${tglPendek(m.mulai)}–${tglPendek(m.tgl)}): ${rupiah(m.total)}`,
    m.jadwalTopup ? `👉 *Hari ini jadwal topup Lion: ${rupiah(m.total)}*` : `Topup berikutnya: ${HARI_TOPUP}, ${tglPendek(m.akhir)}`,
  ].join("\n");
}

// ---------------------------------------------------------------- Excel (tata letak sama dengan rekap_lion.py)
const MERAH = "C8102E", MERAH_TUA = "8E0B20", MERAH_MUDA = "FBE9EC";
const ABU = "D9D9D9", ABU_MUDA = "F6F6F6", ABU_TEKS = "7F7F7F", HITAM = "222222";
const HIJAU = "1E7B4F", HIJAU_MUDA = "E6F4EC", BIRU = "1F4E79", BIRU_MUDA = "E8F0F8";
const RP = '"Rp"#,##0;("Rp"#,##0);"–"';
const JML = '#,##0;(#,##0);"–"';
const ft = (size = 10, bold = false, color = HITAM, italic = false): Partial<ExcelJS.Font> => ({ name: "Arial", size, bold, color: warna(color), italic });
const TIPIS = sisi(ABU);
const KOTAK = { left: TIPIS, right: TIPIS, top: TIPIS, bottom: TIPIS };
const BAWAH = { bottom: TIPIS };
const TEBAL_ATAS = { top: sisi(MERAH, "medium"), bottom: sisi(MERAH, "medium") };
const rumus = (s: string) => ({ formula: s.replace(/^=/, "") });

function sheetData(ws: ExcelJS.Worksheet, s: Stt[]) {
  const header = ["No", "Nomor STT", "Kategori", "Jam", "Jenis Kiriman", "Kota Tujuan", "Produk", "Berat (kg)", "Total Biaya Kirim", "Total COD",
    ...KOMPONEN, "Status", "Komisi POS"];
  const col = Object.fromEntries(header.map((h, i) => [h, kol(i + 1)]));
  header.forEach((h, i) => {
    const c = ws.getCell(1, i + 1);
    c.value = h;
    c.font = ft(9, true, "FFFFFF");
    c.fill = isi(h !== "Komisi POS" ? MERAH : MERAH_TUA);
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = KOTAK;
  });
  ws.getRow(1).height = 32;
  const a = col["Diskon Booking POS"], b = col["Diskon Forward Rate"];
  s.forEach((x, k) => {
    const i = k + 2;
    const vals = [i - 1, x.stt, x.kategori, keWaktu(x.waktu), x.jenis, x.kota, x.produk, x.berat, x.omzet, x.cod, ...x.diskon, x.status, rumus(`SUM(${a}${i}:${b}${i})`)];
    vals.forEach((v, c) => {
      const cell = ws.getCell(i, c + 1);
      const h = header[c];
      cell.value = v as ExcelJS.CellValue;
      cell.font = ft(9, h === "Komisi POS");
      cell.border = BAWAH;
      cell.alignment = { vertical: "middle", horizontal: ["No", "Kategori", "Jam", "Jenis Kiriman", "Status", "Berat (kg)"].includes(h) ? "center" : undefined };
      if (h === "Jam") cell.numFmt = "hh:mm";
      else if (h === "Berat (kg)") cell.numFmt = "0.##";
      else if (c + 1 >= 9 && h !== "Status") cell.numFmt = RP;
      if (i % 2 === 1) cell.fill = isi(ABU_MUDA);
    });
    ws.getRow(i).height = 18;
  });
  const last = Math.max(s.length + 1, 2);
  const t = last + 1;
  ws.getCell(t, 2).value = "TOTAL (tanpa CNX)";
  const st = `$${col["Status"]}$2:$${col["Status"]}$${last}`;
  for (const h of ["Total Biaya Kirim", "Total COD", ...KOMPONEN, "Komisi POS"]) {
    const L = col[h];
    ws.getCell(`${L}${t}`).value = rumus(`SUMIFS(${L}2:${L}${last},${st},"<>CNX")`);
    ws.getCell(`${L}${t}`).numFmt = RP;
  }
  for (let c = 1; c <= header.length; c++) {
    const cell = ws.getCell(t, c);
    cell.font = ft(10, true, MERAH_TUA);
    cell.fill = isi(MERAH_MUDA);
    cell.border = TEBAL_ATAS;
  }
  ws.getRow(t).height = 22;
  ws.addConditionalFormatting({
    ref: `A2:${kol(header.length)}${last}`,
    rules: [{ type: "expression", priority: 1, formulae: [`$${col["Status"]}2="CNX"`], style: { font: { color: warna(ABU_TEKS), strike: true }, fill: { type: "pattern", pattern: "solid", bgColor: warna("EFEFEF") } } }],
  });
  ws.addConditionalFormatting({
    ref: `${col["Komisi POS"]}2:${col["Komisi POS"]}${last}`,
    rules: [{ type: "expression", priority: 2, formulae: [`$${col["Status"]}2<>"CNX"`], style: { font: { color: warna(HIJAU), bold: true }, fill: { type: "pattern", pattern: "solid", bgColor: warna(HIJAU_MUDA) } } }],
  });
  [5, 20, 11, 7, 11, 22, 11, 8, 14, 12, 13, 12, 13, 13, 9, 13].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.autoFilter = `A1:${kol(header.length)}${last}`;
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return { col, last };
}

function sheetSummary(ws: ExcelJS.Worksheet, s: Stt[], col: Record<string, string>, last: number, m: Modal) {
  [2, 22, 14, 14, 16, 18, 2, 2].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  for (const r of [2, 3, 4]) for (let c = 2; c <= 6; c++) ws.getCell(r, c).fill = isi(MERAH);
  const set = (addr: string, v: ExcelJS.CellValue, font: Partial<ExcelJS.Font>) => {
    ws.getCell(addr).value = v;
    ws.getCell(addr).font = font;
  };
  set("B2", "REKAP HARIAN", ft(9, true, "F7C6CE"));
  set("B3", "Pos Lion Parcel", ft(18, true, "FFFFFF"));
  set("B4", tglId(m.tgl), ft(11, false, "FFFFFF"));
  ws.getRow(2).height = 16;
  ws.getRow(3).height = 28;
  ws.getRow(4).height = 20;

  const R = (h: string) => `DATA!$${col[h]}$2:$${col[h]}$${last}`;
  const ST = R("Status"), KT = R("Kategori");
  const kartu: [string, string, string, string | null, string | null, string, string][] = [
    ["B", "C", "TOTAL KOMISI POS", `SUMIFS(${R("Komisi POS")},${ST},"<>CNX")`, RP, HIJAU, HIJAU_MUDA],
    ["D", "E", "OMZET", `SUMIFS(${R("Total Biaya Kirim")},${ST},"<>CNX")`, RP, HITAM, ABU_MUDA],
    ["F", "F", "STT AKTIF / CANCEL", null, null, HITAM, ABU_MUDA],
  ];
  for (const [c1, c2, label, fm, nf, w, bg] of kartu) {
    for (const r of [6, 7, 8]) for (let c = c1.charCodeAt(0); c <= c2.charCodeAt(0); c++) ws.getCell(`${String.fromCharCode(c)}${r}`).fill = isi(bg);
    if (c1 !== c2) {
      ws.mergeCells(`${c1}6:${c2}6`);
      ws.mergeCells(`${c1}7:${c2}7`);
    }
    set(`${c1}6`, label, ft(8, true, ABU_TEKS));
    ws.getCell(`${c1}6`).alignment = { horizontal: "left", indent: 1, vertical: "bottom" };
    if (fm) {
      ws.getCell(`${c1}7`).value = rumus(fm);
      ws.getCell(`${c1}7`).numFmt = nf!;
    }
    ws.getCell(`${c1}7`).font = ft(16, true, w);
    ws.getCell(`${c1}7`).alignment = { horizontal: "left", indent: 1, vertical: "middle" };
  }
  ws.getCell("F7").value = rumus(`COUNTIFS(${ST},"<>CNX")&" / "&COUNTIFS(${ST},"CNX")`);
  ws.getRow(6).height = 18;
  ws.getRow(7).height = 30;
  ws.getRow(8).height = 8;

  let r = 10;
  set(`B${r}`, "PER KATEGORI", ft(9, true, MERAH));
  r++;
  ["Kategori", "STT Aktif", "STT Cancel", "Omzet", "Komisi POS"].forEach((h, i) => {
    const c = ws.getCell(r, i + 2);
    c.value = h;
    c.font = ft(9, true, "FFFFFF");
    c.fill = isi(MERAH);
    c.alignment = { horizontal: i === 0 ? "left" : "right", indent: 1 };
  });
  ws.getRow(r).height = 20;
  r++;
  const awal = r;
  const kats = [...KATEGORI.map(([, n]) => n), ...(s.some((x) => x.kategori === "LAINNYA") ? ["LAINNYA"] : [])];
  const ket: Record<string, string> = { REGULER: "REGULER  (11LP)", "APP/ECOM": "APP/ECOM  (88LP)" };
  for (const kt of kats) {
    ws.getCell(r, 2).value = kt;
    ws.getCell(r, 3).value = rumus(`COUNTIFS(${KT},B${r},${ST},"<>CNX")`);
    ws.getCell(r, 4).value = rumus(`COUNTIFS(${KT},B${r},${ST},"CNX")`);
    ws.getCell(r, 5).value = rumus(`SUMIFS(${R("Total Biaya Kirim")},${KT},B${r},${ST},"<>CNX")`);
    ws.getCell(r, 6).value = rumus(`SUMIFS(${R("Komisi POS")},${KT},B${r},${ST},"<>CNX")`);
    ws.getCell(r, 2).numFmt = `"${ket[kt] ?? kt}"`;
    for (let c = 2; c <= 6; c++) {
      const cell = ws.getCell(r, c);
      cell.font = ft(10, c === 6, c === 6 ? HIJAU : HITAM);
      cell.border = BAWAH;
      cell.alignment = { horizontal: c === 2 ? "left" : "right", indent: 1 };
      if (c === 3 || c === 4) cell.numFmt = JML;
      else if (c >= 5) cell.numFmt = RP;
    }
    ws.getRow(r).height = 20;
    r++;
  }
  ws.getCell(r, 2).value = "TOTAL";
  for (let c = 3; c <= 6; c++) {
    ws.getCell(r, c).value = rumus(`SUM(${kol(c)}${awal}:${kol(c)}${r - 1})`);
    ws.getCell(r, c).numFmt = c < 5 ? JML : RP;
  }
  for (let c = 2; c <= 6; c++) {
    const cell = ws.getCell(r, c);
    cell.font = ft(10, true, MERAH_TUA);
    cell.fill = isi(MERAH_MUDA);
    cell.border = TEBAL_ATAS;
    cell.alignment = { horizontal: c === 2 ? "left" : "right", indent: 1 };
  }
  ws.getRow(r).height = 22;

  const baris = (label: string, fm: ExcelJS.CellValue, gaya: "biasa" | "hijau" | "biru", garis = true) => {
    ws.getCell(r, 2).value = label;
    ws.getCell(r, 6).value = fm;
    ws.getCell(r, 6).numFmt = RP;
    for (let c = 2; c <= 6; c++) {
      const cell = ws.getCell(r, c);
      if (gaya === "biasa") {
        cell.font = ft(10);
        cell.border = BAWAH;
      } else {
        const [w, bg] = gaya === "hijau" ? [HIJAU, HIJAU_MUDA] : [BIRU, BIRU_MUDA];
        cell.font = ft(10, true, w);
        cell.fill = isi(bg);
        if (garis) cell.border = { top: sisi(w) };
      }
    }
    ws.getCell(r, 6).alignment = { horizontal: "right", indent: 1 };
    ws.getRow(r).height = gaya === "biasa" ? 18 : 20;
    r++;
  };

  r += 2;
  set(`B${r}`, "RINCIAN KOMISI POS  (kolom AC–AF)", ft(9, true, MERAH));
  r++;
  const mulai = r;
  for (const h of KOMPONEN) baris(h, rumus(`SUMIFS(${R(h)},${ST},"<>CNX")`), "biasa");
  const barisKomisi = r;
  baris("Total Komisi POS", rumus(`SUM(F${mulai}:F${r - 1})`), "hijau");

  r += 1;
  set(`B${r}`, "MODAL LION  (saldo Genesis terpotong)", ft(9, true, BIRU));
  r++;
  const rOmzet = r;
  baris("Omzet", rumus("D7"), "biasa");
  baris("Dikurangi Komisi POS", rumus(`-F${barisKomisi}`), "biasa");
  baris("Modal terpakai hari ini", rumus(`SUM(F${rOmzet}:F${r - 1})`), "biru");
  baris(`Akumulasi periode topup (${tglPendek(m.mulai)} – ${tglPendek(m.tgl)}, ${m.hari} hari)`, Math.round(m.total * 100) / 100, "biru", false);
  set(`B${r}`, m.jadwalTopup ? "👉 Hari ini jadwal topup: topup saldo Lion sebesar akumulasi di atas." : `Topup berikutnya: ${HARI_TOPUP}, ${tglPendek(m.akhir)}.`, ft(9, true, BIRU));

  r += 2;
  const dibuat = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
  for (const t of [
    "• Komisi POS = jumlah kolom AC–AF ekspor Genesis (Laporan STT › Detail biaya).",
    "• STT berstatus CNX (cancel) tidak dihitung; di sheet DATA ditandai abu-abu dicoret.",
    "• Kategori dari awalan resi: 11LP = REGULER, 88LP = APP/ECOM.",
    "• Modal terpakai = Omzet − Komisi POS. Akumulasi dari rekap Lion hari-hari sebelumnya di Supabase.",
    `• Dibuat ${dibuat} (rekap manual dari web)`,
  ]) set(`B${r++}`, t, ft(8, false, ABU_TEKS, true));
  ws.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
}

export function excelLion(s: Stt[], m: Modal) {
  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true;
  // SUMMARY dibuat duluan supaya jadi sheet pertama, seperti di skrip Python.
  const sum = wb.addWorksheet("SUMMARY", { properties: { tabColor: warna(MERAH) }, views: [{ showGridLines: false }] });
  const data = wb.addWorksheet("DATA", { properties: { tabColor: warna(ABU_TEKS) }, views: [{ state: "frozen", xSplit: 2, ySplit: 1, showGridLines: false }] });
  const { col, last } = sheetData(data, s);
  sheetSummary(sum, s, col, last, m);
  return wb;
}
