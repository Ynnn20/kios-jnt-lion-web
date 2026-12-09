"use client";

import { useTransition } from "react";

// Tombol × di kanan tiap transaksi. `hapus` mengembalikan pesan kesalahan, atau null kalau berhasil.
export default function HapusKas({ hapus, judul }: { hapus: () => Promise<string | null>; judul: string }) {
  const [proses, mulai] = useTransition();

  const jalankan = () => {
    if (!confirm(`Hapus transaksi ${judul}?`)) return;
    mulai(async () => {
      try {
        const salah = await hapus();
        if (salah) alert(salah);
      } catch {
        alert("Koneksi bermasalah, transaksi mungkin belum terhapus. Coba lagi.");
      }
    });
  };

  return (
    <button type="button" className="silang" disabled={proses} aria-label={`Hapus ${judul}`} title="Hapus" onClick={jalankan}>
      {proses ? <span className="putar" aria-hidden="true" /> : "×"}
    </button>
  );
}
