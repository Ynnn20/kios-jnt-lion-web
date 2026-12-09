import { createClient } from "@supabase/supabase-js";

// Hanya dipakai di server (server component / server action). Service role key melewati RLS,
// jadi JANGAN import file ini dari komponen "use client".
export const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

export const hariIni = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

// "2026-12-31" → "2027-01-01"
export const besok = (iso: string) => new Date(Date.parse(iso) + 864e5).toISOString().slice(0, 10);

// Angka belum disetor termasuk hari ini: fungsi DB menghitung tagihan & setoran dengan tanggal < p_tanggal,
// jadi dipanggil dengan tanggal besok.
export const belumDisetor = async () => {
  const p = { p_tanggal: besok(hariIni()) };
  const [t, v] = await Promise.all([db.rpc("jnt_tunggakan", p).single(), db.rpc("jnt_vip_bulan", p).single()]);
  if (t.error || v.error) throw new Error((t.error || v.error)!.message);
  const tg = t.data as { tunggakan: number; sejak: string | null; setor_terakhir: string | null };
  const vp = v.data as { vip_bulan: number; vip_lalu: number; setor_vip_terakhir: string | null };
  return {
    ppCash: Number(tg.tunggakan),
    sejak: tg.sejak,
    setorTerakhir: tg.setor_terakhir,
    vip: Number(vp.vip_bulan) + Number(vp.vip_lalu),
    setorVipTerakhir: vp.setor_vip_terakhir,
  };
};

// "2026-12-09" → "Rabu, 9 Des 2026". timeZone UTC karena string tanggal tanpa jam dibaca sebagai UTC.
export const tanggalId = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

export const rupiah = (n: number | null | undefined) =>
  "Rp" + Math.round(Number(n ?? 0)).toLocaleString("id-ID");
