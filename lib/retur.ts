// "0812-3456 7890" → "081234567890". Kosong → null. Bukan nomor HP → error.
export function rapikanNomor(s: string): string | null {
  const n = s.replace(/[\s\-().]/g, "");
  if (!n) return null;
  if (!/^\+?\d{8,15}$/.test(n)) throw new Error("Nomor seller tidak valid (contoh: 081234567890)");
  return n;
}

// Format nomor untuk link wa.me: 08xx → 628xx, +62xx → 62xx.
export const nomorWa = (n: string) => n.replace(/^\+/, "").replace(/^0/, "62");
