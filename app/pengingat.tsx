"use client";

import { useEffect, useState } from "react";

// Jadwal harian & denda dari SOP kios (lihat CLAUDE.md "Operasional kios").
const JADWAL = [
  { jam: "10:00", teks: "Kios buka · telat >10 menit denda Rp20rb" },
  { jam: "16:00", teks: "Bosspack Lion" },
  { jam: "20:01", teks: "Scan Pick Up" },
  { jam: "21:00", teks: "Closing kios" },
  { jam: "22:30", teks: "Batas dorong karung ke PDR" },
];

const jamWib = () =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());

// Tampil di semua halaman (dipasang di layout). Jam dihitung di browser & diperbarui tiap 30 detik,
// karena layout tidak dirender ulang saat pindah halaman.
export default function Pengingat() {
  const [sekarang, setSekarang] = useState<string | null>(null);
  useEffect(() => {
    const perbarui = () => setSekarang(jamWib());
    perbarui();
    const t = setInterval(perbarui, 30_000);
    return () => clearInterval(t);
  }, []);

  const berikut = sekarang ? JADWAL.find((j) => j.jam > sekarang) : undefined;
  const ringkas = !sekarang ? "Jadwal hari ini" : berikut ? `Berikutnya ${berikut.jam} · ${berikut.teks}` : "Semua jadwal hari ini sudah lewat";

  return (
    <details className="pengingat">
      <summary>
        <span aria-hidden="true">⏰</span>
        <span className="ringkas">{ringkas}</span>
        <span className="lihat">Lihat jadwal</span>
      </summary>
      <ul>
        {JADWAL.map((j) => (
          <li key={j.jam} className={j === berikut ? "berikut" : sekarang && j.jam <= sekarang ? "lewat" : undefined}>
            <b>{j.jam}</b>
            <span>{j.teks}</span>
            {j === berikut && <span className="badge tunggu">berikutnya</span>}
          </li>
        ))}
      </ul>
      <p>⚠ Paket stuck di PU lebih dari 36 jam: denda Rp200rb.</p>
    </details>
  );
}
