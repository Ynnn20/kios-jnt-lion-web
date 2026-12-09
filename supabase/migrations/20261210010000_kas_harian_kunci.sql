-- Kunci unik per transaksi (dibuat di browser). Kiriman ulang karena koneksi lambat/putus ditolak, jadi tidak tercatat dobel.
alter table public.kas_harian add column if not exists kunci uuid unique;
