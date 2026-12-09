// Setor VIP dihitung sejak tanggal ini (sama dengan batas di fungsi Supabase jnt_vip_bulan).
export const MULAI_VIP = "2026-11-01";

// Rincian setor VIP per bulan dari rekap_jnt.tagihan_vip. Total setoran VIP melunasi bulan paling lama dulu,
// sama dengan cara jnt_vip_bulan (setoran dipakai untuk bulan lalu dulu, sisanya bulan ini).
export function vipPerBulan(rekap: { tanggal: string; tagihan_vip: number | string | null }[], disetor: number) {
  const per = new Map<string, number>();
  for (const r of rekap) per.set(r.tanggal.slice(0, 7), (per.get(r.tanggal.slice(0, 7)) ?? 0) + Number(r.tagihan_vip ?? 0));
  let sisaSetor = disetor;
  return [...per]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bulan, tagihan]) => {
      const bayar = Math.max(0, Math.min(tagihan, sisaSetor));
      sisaSetor -= bayar;
      return { bulan, tagihan, disetor: bayar, sisa: tagihan - bayar };
    });
}
