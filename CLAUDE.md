@AGENTS.md

# Kios J&T & Lion — web dashboard

Web internal untuk usaha **MDP (J&T Express) Cilangkap Raya** dan **Pos Lion Parcel** milik Hasyim.
Pengguna: Hasyim (pemilik) dan karyawan kios Gandi & Reno. Mayoritas dibuka dari HP → desain mobile-first.
Bahasa UI dan komentar: Bahasa Indonesia. Zona waktu selalu **Asia/Jakarta** (`hariIni()` di `lib/db.ts`).

## Stack
- Next.js 16 (App Router, `proxy.ts` bukan `middleware.ts`), TypeScript, tanpa Tailwind (CSS polos di `app/globals.css`).
- Supabase project **"Omzet J&T dan Lion Parcel"** (id `zobcgqwfkblbfmygmgfh`, region ap-southeast-1).
- Vercel function region dikunci ke Singapura (`sin1`) di `vercel.json`, satu lokasi dengan Supabase — jangan dihapus (kalau balik ke iad1 default, web jadi lambat).
- Akses DB hanya dari server lewat `lib/db.ts` (service role). Semua tabel RLS aktif tanpa policy → jangan pakai anon key di client.
- Login: halaman `/login` → cookie `sesi` (httpOnly, ditandatangani HMAC, 30 hari), logout lewat `keluar()` di `app/actions.ts`.
  2 peran: **owner** (`APP_USER`/`APP_PASSWORD`, Hasyim) dan **sprinter** (`SPRINTER_USER`/`SPRINTER_PASSWORD`, akun
  bersama Gandi & Reno). Kunci tanda tangan = service key + kedua password (`rahasiaSesi()`), jadi ganti password = semua
  ter-logout. `proxy.ts` membaca sesi, mengisi header `x-peran` (baca lewat `ambilPeran()` di `lib/peran.ts`), dan membatasi
  halaman sprinter lewat `bolehBuka()` di `lib/auth.ts`. Server action yang menulis data uang tetap cek peran sendiri.
- Tes: `node --test lib/*.test.ts`.

## Halaman
- `/` dashboard (owner): belum disetor PP_CASH & VIP (`belumDisetor()` di `lib/db.ts` memanggil `jnt_tunggakan`/`jnt_vip_bulan`
  dengan tanggal **besok** supaya tagihan & setoran hari ini ikut), 7 rekap terakhir J&T & Lion.
- `/setor` (owner): tombol "sudah setor" (insert nominal ke `jnt_setoran`, jenis `pp_cash`/`vip`) + riwayat `jnt_setoran` & `jnt_setor`.
- `/kas` (owner & sprinter): input kas harian ke `kas_harian` (termasuk `no_resi`, bisa beberapa dipisah ", ")
  + pengingat jadwal/denda (`app/pengingat.tsx`).
- `/kas/riwayat?bulan=YYYY-MM` (owner): ringkasan kas per bulan, per layanan/metode, per hari (`lib/kas.ts`).
- `/retur` (owner & sprinter): daftar `retur_paket` (hanya baca) + tombol "paket sudah di kios" dan nama/nomor WA seller,
  disimpan di tabel web sendiri `retur_kios` (PK `no_resi`, tanpa FK ke `retur_paket`).

## Tabel Supabase yang sudah ada (diisi tugas rekap otomatis — jangan diubah strukturnya tanpa tanya)
- `rekap_jnt`, `rekap_lion` (PK `tanggal`): `pesan` = teks WA rekap, `xlsx` bytea, `terkirim_at`. `rekap_jnt.tagihan` = tagihan PP_CASH hari itu, `tagihan_vip`.
- `rekap_jnt_bulanan`, `rekap_lion_bulanan`, `rekap_retur`: format sama, per bulan / retur.
- `jnt_setoran` (jenis `pp_cash`/`vip`, `jumlah`) dan `jnt_setor` (`sampai_tanggal` = lunas s/d tanggal itu) → dasar perhitungan tunggakan.
- `jnt_resi_terekap` (no. waybill yang sudah direkap), `jnt_upload` (token upload data JMS), `retur_paket`.
- Fungsi: `jnt_tunggakan(p_tanggal)`, `jnt_vip_bulan(p_tanggal)`, `panggil_kirim_rekap_wa()` (kirim WA via Fonnte — **jangan dipanggil dari web**).

## Aturan bisnis (jangan diubah tanpa konfirmasi Hasyim)
- **J&T** (rekap harian): semua resi yang diinput hari itu kecuali VOID.
  - CB: VIP 30% ongkir (+ Setor VIP 70%, dihitung per bulan, tempat setor beda), APP/YOYI 25%, JMS 15%, E-COM Rp250/resi.
  - Tagihan ke J&T = Biaya Kirim resi **PP_CASH dengan Tipe Pembayaran TUNAI** (sejak 19 Nov 2026). PP_CASH QRIS/e-wallet tidak ditagih. CC_CASH dibayar penerima.
  - Tagihan PP_CASH disetor berkala ke kolektor (bang Baron), bukan harian. "Belum disetor" = akumulasi sejak setoran terakhir.
- **Lion Parcel**: komisi POS = Diskon Booking POS + Diskon Pickup POS + Diskon Asuransi POS + Diskon Forward Rate. STT CNX tidak dihitung. Resi 11LP = reguler, 88LP = APP/ECOM. Saldo prepaid, topup mingguan (topup kena pajak).
- Pembayaran pelanggan: QRIS Mandiri & tunai; uang J&T dan Lion masuk ke satu rekening yang sama (itulah gunanya `kas_harian.layanan`).

## Rekap otomatis (di luar repo ini)
Skrip Python/JS rekap (`rekap_jnt.py`, `rekap_lion.py`, `ambil_jms.js`, dll.) dan prompt tugas harian
tersimpan di Project claude.ai "J&T & Lion Parcel Finance" dan dijalankan oleh tugas terjadwal tiap malam ~20:45 WIB
di PC kios. Web ini **hanya membaca** hasilnya dari Supabase; jangan menulis ke tabel rekap dari web.

## Operasional kios (konteks untuk fitur berikutnya)
- Jam kerja 10.00–21.00 (telat >10 menit denda Rp20rb). Scan Pick Up jam 20.01, dorong karung ke PDR maks 22.30.
- Paket stuck PU >36 jam denda Rp200rb. CCTV 24 jam. Jumatan kantor tutup sementara.
- Joblist: admin shift, catat cash harian, pickup, scan PU 20.01, scan & masuk bagging, Bosspack Lion 16.00,
  kirim Lion & J&T, pantau stok operasional, retur, CS, closing, kebersihan.
- Pengeluaran rutin: PDR Rp400rb/bln, karung 150pcs Rp250rb, kertas resi 3pcs Rp90rb, gaji Gandi Rp2,5jt, + listrik, kontrakan, wifi, lakban, bubble wrap, tissue.

## Ide berikutnya (belum dibuat)
- Checklist joblist/SOP per shift untuk Gandi & Reno.
- Login per karyawan (Supabase Auth) menggantikan akun bersama sprinter.
- Hapus/koreksi setoran yang salah catat dari web (sekarang lewat Supabase).
