// Tagihan PP_CASH dihitung sejak tanggal ini (akun MDP baru, sama dengan titik awal di jnt_setor).
export const MULAI_PPCASH = "2026-10-28";

// Periode tagihan mingguan bang Baron: Senin–Minggu, dipotong di akhir bulan. Sisa 1–2 hari di ujung bulan
// ikut minggu sebelumnya (contoh tagihan: 16–22 Nov, 23–30 Nov, 1–6 Des 2026).
export function periode(iso: string) {
  const t = new Date(iso);
  const tgl = (hari: number) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), hari)).toISOString().slice(0, 10);
  const akhirBulan = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  let senin = t.getUTCDate() - ((t.getUTCDay() + 6) % 7);
  if (senin > akhirBulan - 2) senin -= 7;
  const minggu = senin + 6;
  return { mulai: tgl(Math.max(senin, 1)), akhir: tgl(minggu >= akhirBulan - 2 ? akhirBulan : minggu) };
}

// Rincian tagihan PP_CASH per minggu (lihat periode()), urut lama → baru. Aturannya sama dengan jnt_tunggakan:
// tagihan s/d lunasSampai (jnt_setor) dianggap lunas, lalu `disetor` (jumlah jnt_setoran setelah tanggal itu)
// melunasi hari yang paling lama dulu.
export function ppCashPerMinggu(
  rekap: { tanggal: string; tagihan: number | string | null }[],
  lunasSampai: string | null,
  disetor: number,
) {
  const per = new Map<string, { mulai: string; akhir: string; tagihan: number; disetor: number; sisa: number }>();
  let sisaSetor = disetor;
  for (const r of rekap.toSorted((a, b) => a.tanggal.localeCompare(b.tanggal))) {
    const tagihan = Number(r.tagihan ?? 0);
    const lunas = lunasSampai !== null && r.tanggal <= lunasSampai;
    const bayar = lunas ? tagihan : Math.min(tagihan, sisaSetor);
    if (!lunas) sisaSetor -= bayar;
    const p = periode(r.tanggal);
    const m = per.get(p.mulai) ?? { tagihan: 0, disetor: 0, sisa: 0 };
    per.set(p.mulai, { ...p, tagihan: m.tagihan + tagihan, disetor: m.disetor + bayar, sisa: m.sisa + tagihan - bayar });
  }
  return [...per.values()];
}
