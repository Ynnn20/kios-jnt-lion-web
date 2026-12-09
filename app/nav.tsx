"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { keluar } from "./actions";

function Logo() {
  // sama dengan app/icon.svg
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#b3262c" />
      <path d="M16 6l10 5v10l-10 5-10-5V11zM6 11l10 5 10-5M16 16v10M11 8.5l10 5v4" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const IKON: Record<string, string> = {
  "/": "M3 11l9-7 9 7v9h-6v-6H9v6H3z",
  "/beranda": "M3 11l9-7 9 7v9h-6v-6H9v6H3z",
  "/setor": "M12 3v13M6 10l6 6 6-6M4 21h16",
  "/kas": "M3 7h18v12H3zM3 11h18M7 15h4",
  "/retur": "M9 5L4 10l5 5M4 10h10a6 6 0 010 10h-3",
  "/stok": "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
  "/bagging": "M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M8 12l3 3 5-6",
  "/rekap": "M6 3h9l4 4v14H6zM9 12h7M9 16h7",
  "/tarif": "M4 4h8l9 9-8 8-9-9zM8 8h.01",
};

// Laptop: menu ikon di kiri. HP: bar atas (logo + Keluar) dan menu ikon di bawah layar.
export default function Nav({ menu, beranda, label }: { menu: { href: string; label: string }[]; beranda: string; label: string }) {
  const path = usePathname();
  return (
    <>
      <header className="topbar">
        <Link href={beranda} className="brand">
          <Logo />
          <span>Kios J&T · Lion</span>
        </Link>
        <form action={keluar} className="logout">
          <button type="submit">Keluar</button>
        </form>
      </header>
      <nav aria-label="Menu utama">
        <Link href={beranda} className="logo" aria-label="Kios J&T · Lion, ke halaman utama">
          <Logo />
        </Link>
        {menu.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className="menu"
            // "/kas/riwayat" ikut menyalakan menu "Kas"; "/" hanya aktif di halaman itu sendiri.
            aria-current={path === m.href || (m.href !== "/" && path.startsWith(m.href + "/")) ? "page" : undefined}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={IKON[m.href]} />
            </svg>
            {m.label}
          </Link>
        ))}
        <form action={keluar} className="logout">
          <small>{label}</small>
          <button type="submit">Keluar</button>
        </form>
      </nav>
    </>
  );
}
