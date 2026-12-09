-- Status paket retur di kios + kontak seller (diisi dari halaman /retur).
-- Tabel terpisah dari retur_paket karena retur_paket diisi tugas rekap otomatis.
-- Tanpa foreign key: kalau rekap otomatis menulis ulang retur_paket, catatan kios tidak ikut hilang.
-- RLS aktif tanpa policy: hanya bisa diakses server web lewat service role key.
create table if not exists public.retur_kios (
  no_resi text primary key,
  sudah_di_kios_at timestamptz,
  nama_seller text,
  no_seller text,
  diubah_oleh text,
  diubah_at timestamptz not null default now()
);

alter table public.retur_kios enable row level security;
