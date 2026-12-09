"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { keluar } from "./actions";

function Logo() {
  // sama dengan app/icon.svg
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#fff" />
      <path d="M16 6l10 5v10l-10 5-10-5V11zM6 11l10 5 10-5M16 16v10M11 8.5l10 5v4" fill="none" stroke="#c62828" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// Laptop: sidebar tetap di kiri. HP: bar atas dengan tombol ☰ yang membuka sidebar dari kiri.
export default function Nav({ menu, beranda, label }: { menu: { href: string; label: string }[]; beranda: string; label: string }) {
  const path = usePathname();
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    addEventListener("keydown", tutup);
    return () => removeEventListener("keydown", tutup);
  }, [buka]);

  const brand = (
    <Link href={beranda} className="brand" onClick={() => setBuka(false)} aria-label="Kios J&T · Lion, ke halaman utama">
      <Logo />
      <span>Kios J&T · Lion</span>
    </Link>
  );

  return (
    <>
      <header className="topbar">
        <button type="button" className="burger" aria-label="Buka menu" aria-expanded={buka} aria-controls="menu" onClick={() => setBuka(true)}>
          ☰
        </button>
        {brand}
      </header>
      <nav id="menu" className={buka ? "buka" : undefined} aria-label="Menu utama">
        {brand}
        {menu.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            onClick={() => setBuka(false)}
            // "/kas/riwayat" ikut menyalakan menu "Kas"; "/" hanya aktif di halaman itu sendiri.
            aria-current={path === m.href || (m.href !== "/" && path.startsWith(m.href + "/")) ? "page" : undefined}
          >
            {m.label}
          </Link>
        ))}
        <form action={keluar} className="keluar">
          <small>Masuk sebagai {label}</small>
          <button type="submit">Keluar</button>
        </form>
      </nav>
      {buka && <div className="tirai" onClick={() => setBuka(false)} aria-hidden="true" />}
    </>
  );
}
