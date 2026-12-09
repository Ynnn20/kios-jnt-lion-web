-- No. resi yang dibayar (mis. pelanggan bayar tunai). Bisa lebih dari satu, dipisah ", ".
alter table public.kas_harian add column if not exists no_resi text;
