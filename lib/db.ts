import { createClient } from "@supabase/supabase-js";

// Hanya dipakai di server (server component / server action). Service role key melewati RLS,
// jadi JANGAN import file ini dari komponen "use client".
export const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

export const hariIni = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export const rupiah = (n: number | null | undefined) =>
  "Rp" + Math.round(Number(n ?? 0)).toLocaleString("id-ID");
