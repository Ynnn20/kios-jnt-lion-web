import { db } from "./db";
import { MULAI_AKUN_BARU } from "./retur";

export type Kios = {
  no_resi: string;
  sudah_di_kios_at: string | null;
  dihubungi_at: string | null;
  selesai_at: string | null;
  nama_seller: string | null;
  no_seller: string | null;
};

// Paket retur yang diurus (tanpa retur J&T akun lama) + status & seller dari retur_kios. Dipakai /retur dan /beranda.
export async function ambilRetur() {
  const [retur, kios] = await Promise.all([
    db
      .from("retur_paket")
      .select("no_resi, layanan, tgl_kirim, tujuan, info, tgl_retur")
      .or(`layanan.neq.jnt,tgl_kirim.is.null,tgl_kirim.gte.${MULAI_AKUN_BARU}`)
      .order("tgl_retur", { ascending: false, nullsFirst: true })
      .limit(500),
    db
      .from("retur_kios")
      .select("no_resi, sudah_di_kios_at, dihubungi_at, selesai_at, nama_seller, no_seller")
      .order("diubah_at", { ascending: false })
      .limit(1000),
  ]);
  const error = retur.error ?? kios.error;
  if (error) return { error: error.message, paket: [], kios: [] as Kios[] };
  const status = new Map((kios.data as Kios[]).map((k) => [k.no_resi, k]));
  return { error: null, paket: retur.data!.map((r) => ({ ...r, kios: status.get(r.no_resi) })), kios: kios.data as Kios[] };
}
