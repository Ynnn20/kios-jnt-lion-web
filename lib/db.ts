import { createClient } from "@supabase/supabase-js";

// Hanya dipakai di server (server component / server action). Service role key melewati RLS,
// jadi JANGAN import file ini dari komponen "use client".
export const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

export const hariIni = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

// "2026-12-09" → "Rabu, 9 Des 2026". timeZone UTC karena string tanggal tanpa jam dibaca sebagai UTC.
export const tanggalId = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

export const rupiah = (n: number | null | undefined) =>
  "Rp" + Math.round(Number(n ?? 0)).toLocaleString("id-ID");
