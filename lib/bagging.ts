import type { Nilai, Tabel } from "./rekap/umum";

const teks = (v: Nilai) => String(v ?? "").trim();
const PACK = /scan\s*-?pack|bagging/i;
// "Belum scan pack", "Batal bagging", "Unpack" bukan bukti sudah di-scan.
const BUKAN = /belum|tidak|gagal|batal|bongkar|unpack|unscan/i;
const KOSONG = /^(|-|0|n|no|false)$/i;

// Cek dari file ekspor JMS mana resi yang belum Scan Pack. Boleh beberapa file sekaligus (mis. daftar resi + riwayat scan):
// semua resi di semua file dikumpulkan, lalu dicari bukti Scan Pack-nya. Tanpa bukti yang jelas, resi dianggap BELUM
// (lebih baik dicek ulang daripada terlewat dan kena denda).
export function cekBagging(tabel: { nama: string; isi: Tabel }[]) {
  const semua = new Set<string>();
  const pack = new Set<string>();
  let adaData = false;
  for (const { nama, isi } of tabel) {
    const kResi = isi.kolom.find((k) => /waybill/i.test(k)) ?? isi.kolom.find((k) => /resi/i.test(k));
    if (!kResi) throw new Error(`${nama}: kolom No. Waybill tidak ada. Pastikan file ekspor dari JMS.`);
    const kVoid = isi.kolom.find((k) => /void/i.test(k));
    const kPack = isi.kolom.filter((k) => PACK.test(k));
    if (kPack.length) adaData = true;
    for (const b of isi.baris) {
      const resi = teks(b[kResi]).toUpperCase();
      if (!resi || (kVoid && teks(b[kVoid]).toLowerCase() === "void")) continue;
      semua.add(resi);
      for (const k of isi.kolom) {
        if (k === kResi) continue;
        const v = teks(b[k]);
        if (PACK.test(v)) adaData = true;
        if (BUKAN.test(v)) continue;
        if (kPack.includes(k) ? !KOSONG.test(v) : PACK.test(v)) pack.add(resi);
      }
    }
  }
  if (semua.size === 0) throw new Error("Tidak ada resi di file ini.");
  if (!adaData) throw new Error("File ini berisi resi, tapi tidak ada data Scan Pack-nya. Pakai ekspor riwayat scan dari JMS.");
  return { total: semua.size, belum: [...semua].filter((r) => !pack.has(r)).sort() };
}
