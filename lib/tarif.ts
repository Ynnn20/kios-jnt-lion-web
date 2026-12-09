import { db } from "./db";
import type { Tarif } from "./rekap/jnt";

// Baris tabel Supabase tarif_rekap ↔ field Tarif. Persen disimpan sebagai pecahan (0.35), E-COM dalam rupiah.
export const DAFTAR_TARIF = [
  { kunci: "cb_vip", field: "cbVip", jenis: "persen" },
  { kunci: "cb_vip_hbo", field: "cbVipHbo", jenis: "persen" },
  { kunci: "cb_app", field: "cbApp", jenis: "persen" },
  { kunci: "cb_jms", field: "cbJms", jenis: "persen" },
  { kunci: "komisi_ecom", field: "ecom", jenis: "rupiah" },
] as const;

export async function ambilTarif(): Promise<Tarif> {
  const { data, error } = await db.from("tarif_rekap").select("kunci, nilai");
  if (error) throw new Error("Gagal ambil tarif: " + error.message);
  const nilai = new Map(data.map((r) => [r.kunci as string, Number(r.nilai)]));
  const t = {} as Tarif;
  for (const d of DAFTAR_TARIF) {
    const n = nilai.get(d.kunci);
    if (n === undefined || !Number.isFinite(n)) throw new Error(`Tarif ${d.kunci} belum diisi di menu Tarif`);
    t[d.field] = n;
  }
  return t;
}
