# Kios J&T & Lion — web dashboard

Dashboard harian MDP J&T Cilangkap Raya & Pos Lion Parcel (Next.js + Supabase). Konteks lengkap untuk Claude Code ada di `CLAUDE.md`.

## Jalankan
1. `npm install`
2. `cp .env.example .env.local`, isi `SUPABASE_SERVICE_ROLE_KEY`, `APP_PASSWORD` (owner) dan `SPRINTER_PASSWORD` (Gandi & Reno)
3. Jalankan semua file di `supabase/migrations/` sekali, urut nama file (SQL Editor Supabase, atau minta Claude Code). Sudah dijalankan di project produksi.
4. `npm run dev` → http://localhost:3000/login (owner: `APP_USER` / `APP_PASSWORD`; sprinter: `SPRINTER_USER` / `SPRINTER_PASSWORD`).
   Ganti password di env = semua yang sedang login otomatis keluar.
   Folder ini mengandung `&`, jadi di Windows `npm run dev` bisa gagal; pakai `node node_modules/next/dist/bin/next dev`.

Tes: `node --test "lib/**/*.test.ts"`

## Deploy
Import repo ke Vercel, isi 6 variabel dari `.env.example` di Settings → Environment Variables.
