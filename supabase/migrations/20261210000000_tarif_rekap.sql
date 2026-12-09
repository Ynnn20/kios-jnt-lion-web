-- Tarif komisi untuk rekap J&T: satu sumber untuk web (rekap manual) dan skrip rekap otomatis (rekap_jnt.py).
-- Persen disimpan sebagai pecahan (0.35 = 35%); komisi_ecom dalam rupiah per resi.
-- Setor VIP tidak disimpan: = 100% − CB VIP (resi HBO: 100% − cb_vip_hbo), ditambah asuransi.
-- Diubah dari halaman /tarif (owner). RLS aktif tanpa policy: hanya lewat service role key.
create table if not exists public.tarif_rekap (
  kunci text primary key check (kunci in ('cb_vip', 'cb_vip_hbo', 'cb_app', 'cb_jms', 'komisi_ecom')),
  nilai numeric not null check (nilai >= 0),
  label text not null,
  diubah_at timestamptz not null default now(),
  diubah_oleh text
);

alter table public.tarif_rekap enable row level security;

-- Nilai awal: update komisi 10 Des 2026 (E-COM Rp350/resi, VIP 35% (HBO 10%), JMS 25%, APP 25%).
insert into public.tarif_rekap (kunci, nilai, label, diubah_oleh) values
  ('cb_vip', 0.35, 'CB VIP (diskon VIP, dari Harga Standar)', 'migration'),
  ('cb_vip_hbo', 0.10, 'CB VIP layanan HBO (dari Harga Standar)', 'migration'),
  ('cb_app', 0.25, 'CB APP & YOYI (dari Biaya Kirim)', 'migration'),
  ('cb_jms', 0.25, 'CB JMS (dari Biaya Kirim)', 'migration'),
  ('komisi_ecom', 350, 'Komisi E-COM per resi (Rp)', 'migration')
on conflict (kunci) do nothing;
