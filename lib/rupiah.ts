// Terpisah dari db.ts supaya boleh dipakai komponen "use client".
export const rupiah = (n: number | null | undefined) =>
  "Rp" + Math.round(Number(n ?? 0)).toLocaleString("id-ID");
