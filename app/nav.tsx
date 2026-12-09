"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/", label: "Dashboard" },
  { href: "/kas", label: "Kas Harian" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav>
      <Link href="/" className="brand" aria-label="Kios J&T · Lion, ke dashboard">
        {/* sama dengan app/icon.svg */}
        <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="#fff" />
          <path d="M16 6l10 5v10l-10 5-10-5V11zM6 11l10 5 10-5M16 16v10M11 8.5l10 5v4" fill="none" stroke="#c62828" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <span>Kios J&T · Lion</span>
      </Link>
      {MENU.map((m) => (
        <Link key={m.href} href={m.href} aria-current={path === m.href ? "page" : undefined}>
          {m.label}
        </Link>
      ))}
    </nav>
  );
}
