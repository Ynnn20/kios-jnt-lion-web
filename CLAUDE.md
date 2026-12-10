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
- Tes: `node --test "lib/**/*.test.ts"` (tes kecocokan rekap butuh file di `contoh-rekap/`, yang tidak di-commit; tanpa itu dilewati).

## Halaman
- `/` dashboard (owner): belum disetor PP_CASH & VIP (`belumDisetor()` di `lib/db.ts` memanggil `jnt_tunggakan`/`jnt_vip_bulan`
  dengan tanggal **besok** supaya tagihan & setoran hari ini ikut), rincian setor VIP per bulan di kartu VIP (`lib/vip.ts`,
  setoran melunasi bulan paling lama dulu, sama dengan `jnt_vip_bulan`), rincian PP_CASH per minggu mengikuti periode tagihan bang Baron (Senin–Minggu dipotong akhir bulan; `lib/ppcash.ts`, aturan lunas sama dengan `jnt_tunggakan`), 7 rekap terakhir J&T & Lion.
  Susunan: grafik pemasukan 7 hari (`app/grafik.tsx`), lalu panel J&T (merah) di kiri dan Lion (biru) di kanan. Angka pemasukan,
  resi, modal & topup dibaca dari teks `pesan` rekap (`lib/pesan.ts`), jadi kalau format teks WA berubah, polanya ikut diubah.
- `/setor` (owner): tombol "sudah setor" (insert nominal ke `jnt_setoran`, jenis `pp_cash`/`vip`) + riwayat `jnt_setoran` & `jnt_setor`.
- Semua halaman: pengingat jadwal/denda (`app/pengingat.tsx`, client) dipasang di layout; menu ikon di kiri (laptop) / di bawah layar (HP).
  Tema gelap tetap, font Plus Jakarta Sans (`next/font`), warna di `:root` `app/globals.css`.
- `/beranda` (halaman awal sprinter): kas hari ini + tugas tertunda (retur & stok).
- `/kas` (owner & sprinter): input kas harian ke `kas_harian` (termasuk `no_resi`, bisa beberapa dipisah ", "). Form di `app/kas/form.tsx`:
  tombol terkunci + loading saat menyimpan, dan kolom unik `kunci` (uuid dari browser) menolak kiriman ulang supaya tidak dobel.
  Scan resi: kamera langsung (`app/kas/kamera.tsx`, harga harus terbaca sama 2×) atau foto, dibaca di HP (`app/kas/pindai.ts`: barcode zxing-wasm, tulisan tesseract.js; aturan di `lib/pindai.ts`). Harga J&T = "IDR",
  Lion = "Total Biaya Rp" yang cocok dengan B. Kirim + B. Lainnya (nol di resi Lion bercoret, sering salah baca). Filenya disalin `scripts/salin-pindai.mjs` ke `public/pindai/` (tidak di-commit) sebelum dev/build.
  Kartu "Uang masuk" untuk sprinter (juga di `/beranda`) = masuk − pengeluaran; untuk owner tetap uang masuk kotor. Kartu "Pengeluaran" hanya untuk owner.
  Hapus transaksi = isi `dihapus_at`/`dihapus_oleh` (sprinter hanya hari ini); semua query total wajib menyaring `dihapus_at is null`.
- `/kas/riwayat?bulan=YYYY-MM` (owner): ringkasan kas per bulan, per layanan/metode, per hari (`lib/kas.ts`), dan daftar transaksi yang dihapus.
- `/retur` (owner & sprinter): tugas retur per langkah (Belum sampai → Di kios → Dihubungi → Selesai/diambil seller), cari resi,
  chat WA seller, seller bisa dipilih ulang. `retur_paket` hanya dibaca; status disimpan di tabel web sendiri `retur_kios`
  (PK `no_resi`, tanpa FK; langkah = kolom waktu `sudah_di_kios_at`/`dihubungi_at`/`selesai_at`, lihat `langkah()` di `lib/retur.ts`).
  Retur J&T yang dikirim sebelum akun baru (`MULAI_AKUN_BARU` = 5 Des 2026) tidak ditampilkan.
- `/bagging` (owner & sprinter): cek bagging J&T. Upload ekspor JMS → `POST /bagging/proses` → resi yang belum Scan Pack (`lib/bagging.ts`).
  Tidak disimpan ke database. Format ekspor riwayat scan JMS **belum pernah dicocokkan dengan file asli** (pencarian teks "scan pack"/"bagging").
- `/stok` (owner & sprinter): kondisi barang operasional (Aman/Menipis/Habis) di tabel web `stok_kios`; tambah/hapus barang khusus owner.
  Yang menipis/habis tampil di dashboard owner.
- `/rekap` (owner): rekap manual. Upload Excel mentah JMS (+ opsional daftar resi TUNAI) / Genesis → `POST /rekap/proses`
  → teks WA + Excel rekap untuk diunduh. **Tidak menulis** ke tabel rekap. Logika = port `rekap_jnt.py` (mode harian) dan
  `rekap_lion.py` di `lib/rekap/` (exceljs); kalau skrip Python berubah, port ini ikut diubah dan tes kecocokan dijalankan.
  Akumulasi modal Lion dibaca dari teks `rekap_lion.pesan` hari-hari sebelumnya (pengganti `modal_lion.csv`).
  Tarif J&T dibaca dari tabel `tarif_rekap` (`ambilTarif()` di `lib/tarif.ts`), bukan ditulis di kode.
- `/tarif` (owner): ubah tarif komisi J&T di tabel web `tarif_rekap` (kunci `cb_vip`, `cb_vip_hbo`, `cb_app`, `cb_jms`,
  `komisi_ecom`; persen disimpan pecahan 0.35). Setor VIP tidak disimpan: = 100% − CB VIP (HBO: 100% − `cb_vip_hbo`) + asuransi.
  Skrip `rekap_jnt.py` rekap otomatis **belum** membaca tabel ini sampai diubah di Project claude.ai.

## Tabel Supabase yang sudah ada (diisi tugas rekap otomatis — jangan diubah strukturnya tanpa tanya)
- `rekap_jnt`, `rekap_lion` (PK `tanggal`): `pesan` = teks WA rekap, `xlsx` bytea, `terkirim_at`. `rekap_jnt.tagihan` = tagihan PP_CASH hari itu, `tagihan_vip`.
- `rekap_jnt_bulanan`, `rekap_lion_bulanan`, `rekap_retur`: format sama, per bulan / retur.
- `jnt_setoran` (jenis `pp_cash`/`vip`, `jumlah`) dan `jnt_setor` (`sampai_tanggal` = lunas s/d tanggal itu) → dasar perhitungan tunggakan.
- `jnt_resi_terekap` (no. waybill yang sudah direkap), `jnt_upload` (token upload data JMS), `retur_paket`.
- Fungsi: `jnt_tunggakan(p_tanggal)`, `jnt_vip_bulan(p_tanggal)`, `panggil_kirim_rekap_wa()` (kirim WA via Fonnte — **jangan dipanggil dari web**).

## Aturan bisnis (jangan diubah tanpa konfirmasi Hasyim)
- **J&T** (rekap harian): semua resi yang diinput hari itu kecuali VOID.
  - CB: VIP = Harga Standar × CB VIP (layanan HBO: CB VIP HBO), APP/YOYI & JMS = Biaya Kirim × tarif, E-COM = komisi tetap/resi.
    Angka tarif ada di tabel `tarif_rekap` (menu Tarif). Per 10 Des 2026: VIP 35% (HBO 10%), APP/YOYI 25%, JMS 25%, E-COM Rp350.
  - Setor VIP = Harga Standar × (100% − CB VIP) + asuransi (Total Biaya − Biaya Kirim); dihitung per bulan, tempat setor beda.
    (Rumus sejak 10 Des 2026, sama dengan file TAGIHAN VIP; sebelumnya CB 30% / setor 70% dari Biaya Kirim.)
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
