# Kios J&T & Lion — web dashboard

Dashboard harian MDP J&T Cilangkap Raya & Pos Lion Parcel (Next.js + Supabase). Konteks lengkap untuk Claude Code ada di `CLAUDE.md`.

## Jalankan
1. `npm install`
2. `cp .env.example .env.local`, isi `SUPABASE_SERVICE_ROLE_KEY` dan `APP_PASSWORD`
3. Jalankan `supabase/migrations/20261209000000_kas_harian.sql` sekali (SQL Editor Supabase, atau minta Claude Code)
4. `npm run dev` → http://localhost:3000 (login: `APP_USER` / `APP_PASSWORD`)

Tes: `node --test lib/*.test.ts`

## Deploy
Import repo ke Vercel, isi 4 variabel dari `.env.example` di Settings → Environment Variables.
