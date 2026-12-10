// Olah hasil baca foto resi: nomor dari barcode, harga dari tulisan (OCR).
export type Layanan = "jnt" | "lion";

const LION = /^\d{2}LP\d{8,}$/;
const JNT = /^(J[A-Z]\d{8,}|\d{10,12})$/;

export const layananResi = (resi: string): Layanan | null => (LION.test(resi) ? "lion" : JNT.test(resi) ? "jnt" : null);

// Resi yang dikenal dari semua barcode di foto (barcode yang sama biasanya tercetak 2–3 kali).
export const pilihResi = (barcode: string[]) => [...new Set(barcode.map((b) => b.trim().toUpperCase()))].filter((b) => layananResi(b));

const wajar = (n: number) => n >= 1000 && n < 100_000_000;

// J&T: angka setelah "IDR" (tercetak dua kali di resi).
function hargaJnt(teks: string) {
  return [...teks.matchAll(/[I1l|]\s?DR[\s.:]*(\d{1,3}(?:\s?[.,]\s?\d{3})+)(?!\d)/gi)].map((m) => Number(m[1].replace(/\D/g, "")));
}

// Angka nol di resi Lion bercoret, sering terbaca 6, 8, atau huruf. "36.10d" → semua kemungkinan angkanya.
function kemungkinan(baca: string): number[] {
  const isi = baca.replace(/[.,\s]/g, "");
  if (isi === "0" || isi === "O") return [0];
  if (!/^[0-9a-z@]{3,8}$/i.test(isi)) return [];
  let hasil = [""];
  for (const c of isi) {
    const pilihan = /[068a-z@]/i.test(c) ? ["0", "6", "8"] : [c];
    hasil = hasil.flatMap((h) => pilihan.map((p) => h + p));
  }
  return hasil.filter((h) => h[0] !== "0").map(Number);
}

// Lion: Total Biaya = B. Kirim + B. Lainnya dibulatkan ke atas ke Rp100. Hanya total yang cocok dengan hitungan itu yang dipakai,
// jadi salah baca angka nol ketahuan.
function hargaLion(teks: string) {
  const [total, kirim, lain] = [0, 1, 2].map(() => new Set<number>());
  for (const bagian of teks.split(/total\s*biaya/i).slice(1)) {
    const angka = [...bagian.matchAll(/R[po]\s?([0-9a-z@][0-9a-z@.,]*(?: \d{3}\b)?)/gi)].slice(0, 3);
    // Rp pertama harus total: kalau sudah lewat tulisan "B. Kirim", totalnya tidak terbaca.
    if (!angka.length || /B\W{0,3}K[il]r/i.test(bagian.slice(0, angka[0].index))) continue;
    [total, kirim, lain].forEach((set, i) => angka[i] && kemungkinan(angka[i][1]).forEach((n) => set.add(n)));
  }
  return [...total].filter(
    (t) => t % 100 === 0 && [...kirim].some((k) => [...lain].some((l) => t - k - l >= 0 && t - k - l < 100)),
  );
}

// Kemungkinan harga yang dibayar pelanggan. Satu = yakin; beberapa = biar sprinter yang memilih; kosong = ketik sendiri.
export function bacaHarga(teks: string, layanan: Layanan): number[] {
  const calon = [...new Set(layanan === "jnt" ? hargaJnt(teks) : hargaLion(teks))].filter(wajar).sort((x, y) => x - y);
  return calon.length <= 4 ? calon : [];
}

// Sudut putar foto (derajat) dari arah barcode. Resi J&T punya barcode tegak juga, jadi diambil arah terbanyak.
export function sudutFoto(arah: number[]): number {
  const selisih = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
  const teman = arah.map((a) => arah.filter((b) => selisih(a, b) < 15).length);
  return arah.length ? arah[teman.indexOf(Math.max(...teman))] : 0;
}

// Resi VIP yang ditagih bulanan: pelanggan tidak membayar di loket.
export const resiBulanan = (teks: string) => /\bBULANAN\b/i.test(teks);
