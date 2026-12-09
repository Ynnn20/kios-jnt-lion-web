import type { Metadata, Viewport } from "next";
import { beranda } from "@/lib/auth";
import { ambilPeran } from "@/lib/peran";
import Nav from "./nav";
import Pengingat from "./pengingat";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kios J&T & Lion",
  description: "Dashboard harian MDP J&T Cilangkap Raya & Pos Lion Parcel",
};

// Warna bar browser di HP ikut tema terang/gelap.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#8e0000" },
    { media: "(prefers-color-scheme: dark)", color: "#5a0000" },
  ],
};

const MENU = {
  owner: [
    { href: "/", label: "Dashboard" },
    { href: "/setor", label: "Setor" },
    { href: "/kas", label: "Kas" },
    { href: "/retur", label: "Retur" },
    { href: "/rekap", label: "Rekap manual" },
    { href: "/tarif", label: "Tarif" },
  ],
  sprinter: [
    { href: "/kas", label: "Kas Harian" },
    { href: "/retur", label: "Retur" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Kosong di halaman login (proxy tidak mengisi x-peran di sana) → tanpa menu.
  const peran = await ambilPeran();
  return (
    <html lang="id">
      <body className={peran ? "ada-menu" : undefined}>
        {peran && <Nav menu={MENU[peran]} beranda={beranda(peran)} label={peran === "owner" ? "Owner" : "Sprinter"} />}
        <main>
          {peran && <Pengingat />}
          {children}
        </main>
      </body>
    </html>
  );
}
