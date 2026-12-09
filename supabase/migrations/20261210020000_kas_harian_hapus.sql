-- Hapus transaksi salah input: baris hanya ditandai (tidak benar-benar dihapus) supaya owner bisa memeriksanya.
alter table public.kas_harian add column if not exists dihapus_at timestamptz, add column if not exists dihapus_oleh text;
