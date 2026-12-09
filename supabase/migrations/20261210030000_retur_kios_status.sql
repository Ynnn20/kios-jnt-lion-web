-- Langkah retur: di kios (sudah_di_kios_at) -> seller dihubungi -> selesai (sudah diambil seller).
alter table public.retur_kios add column if not exists dihubungi_at timestamptz, add column if not exists selesai_at timestamptz;
