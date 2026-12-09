import ExcelJS from "exceljs";

// Helper bersama untuk rekap manual (port dari rekap_jnt.py / rekap_lion.py di Project claude.ai).
export type Nilai = string | number | null;
export type Baris = Record<string, Nilai>;
export type Tabel = { kolom: string[]; baris: Baris[] };

const dua = (n: number) => String(n).padStart(2, "0");

// Isi sel exceljs → string/angka biasa. Tanggal jadi "YYYY-MM-DD HH:mm:ss" (sama dengan ekspor JMS/Genesis).
function isiSel(v: ExcelJS.CellValue): Nilai {
  if (v === null || v === undefined) return null;
  if (v instanceof Date)
    return `${v.getUTCFullYear()}-${dua(v.getUTCMonth() + 1)}-${dua(v.getUTCDate())} ${dua(v.getUTCHours())}:${dua(v.getUTCMinutes())}:${dua(v.getUTCSeconds())}`;
  if (typeof v === "object") {
    if ("result" in v) return isiSel(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    return null;
  }
  return typeof v === "boolean" ? String(v) : v;
}

// Sheet pertama, baris 1 = judul kolom.
export async function bacaTabel(data: ArrayBuffer): Promise<Tabel> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("File Excel kosong");
  const kolom: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, i) => (kolom[i - 1] = String(isiSel(c.value) ?? "").trim()));
  const baris: Baris[] = [];
  ws.eachRow((row, r) => {
    if (r === 1) return;
    const b: Baris = {};
    kolom.forEach((k, i) => k && (b[k] = isiSel(row.getCell(i + 1).value)));
    baris.push(b);
  });
  return { kolom: kolom.filter(Boolean), baris };
}

export function wajibKolom(t: Tabel, wajib: string[], nama: string) {
  const kurang = wajib.filter((k) => !t.kolom.includes(k));
  if (kurang.length) throw new Error(`Bukan file ${nama}: kolom ${kurang.join(", ")} tidak ada`);
}

export const angka = (v: Nilai) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : 0;
};
export const teks = (v: Nilai) => String(v ?? "").trim();

// Bulatkan .5 ke atas seperti Decimal ROUND_HALF_UP di Python; titik sebagai pemisah ribuan.
export const rupiah = (x: number) => "Rp" + Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

// "2026-12-09" → Date UTC tengah malam; hariKe: Senin = 0 … Minggu = 6 (seperti weekday() Python).
export const keTanggal = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
export const hariKe = (d: Date) => (d.getUTCDay() + 6) % 7;
export const geserHari = (iso: string, n: number) => new Date(keTanggal(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
export const tglId = (iso: string) => {
  const d = keTanggal(iso);
  return `${HARI[hariKe(d)]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const tglPendek = (iso: string) => {
  const d = keTanggal(iso);
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()].slice(0, 3)}`;
};

// "2026-12-09 20:11:16" → Date (jam dinding, disimpan sebagai UTC supaya exceljs menulis jam yang sama).
export const keWaktu = (v: Nilai) => {
  const s = teks(v);
  const d = new Date(s.slice(0, 19).replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? null : d;
};

// ---- gaya exceljs (setara openpyxl) ----
export const warna = (hex: string) => ({ argb: "FF" + hex });
export const isi = (hex: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: warna(hex) });
export const sisi = (hex: string, style: ExcelJS.BorderStyle = "thin"): Partial<ExcelJS.Border> => ({ style, color: warna(hex) });
export const kol = (n: number) => {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
export const noKol = (huruf: string) => [...huruf].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);

export async function keBase64(wb: ExcelJS.Workbook) {
  return Buffer.from(await wb.xlsx.writeBuffer()).toString("base64");
}
