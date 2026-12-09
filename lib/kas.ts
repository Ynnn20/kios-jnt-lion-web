type Arus = { masuk: number; keluar: number };
export type BarisKas = { tanggal: string; jenis: string; layanan: string; metode: string; nominal: number | string };

// Total kas sebulan: keseluruhan, per "layanan metode" (mis. "jnt qris"), dan per tanggal.
export function ringkasKas(rows: BarisKas[]) {
  const total: Arus = { masuk: 0, keluar: 0 };
  const per: Record<string, Arus> = {};
  const harian: Record<string, Arus> = {};
  for (const r of rows) {
    const j = r.jenis === "keluar" ? "keluar" : "masuk";
    const n = Number(r.nominal);
    total[j] += n;
    (per[`${r.layanan} ${r.metode}`] ??= { masuk: 0, keluar: 0 })[j] += n;
    (harian[r.tanggal] ??= { masuk: 0, keluar: 0 })[j] += n;
  }
  return { total, per, harian };
}

// "jy123, jy456  11lp789" → "JY123, JY456, 11LP789". Kosong → null. Format aneh → error.
export function rapikanResi(s: string): string | null {
  const daftar = s.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  if (daftar.length === 0) return null;
  if (daftar.length > 20) throw new Error("Maksimal 20 resi per transaksi");
  const salah = daftar.find((r) => !/^[A-Z0-9]{6,25}$/.test(r));
  if (salah) throw new Error(`No. resi tidak valid: ${salah}`);
  return [...new Set(daftar)].join(", ");
}

// "2026-12" → "2027-01" (geser = 1) atau "2026-11" (geser = -1)
export function geserBulan(bulan: string, geser: number) {
  const [y, m] = bulan.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + geser, 1));
  return d.toISOString().slice(0, 7);
}
