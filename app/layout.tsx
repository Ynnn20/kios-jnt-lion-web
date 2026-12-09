import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { beranda } from "@/lib/auth";
import { ambilPeran } from "@/lib/peran";
import Nav from "./nav";
import Pengingat from "./pengingat";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kios J&T & Lion",
  description: "Dashboard harian MDP J&T Cilangkap Raya & Pos Lion Parcel",
};

const huruf = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--huruf" });

// Warna bar browser di HP, sama dengan --menu di globals.css.
export const viewport: Viewport = { themeColor: "#0b101a", viewportFit: "cover" };

const MENU = {
  owner: [
    { href: "/", label: "Beranda" },
    { href: "/setor", label: "Setor" },
    { href: "/kas", label: "Kas" },
    { href: "/retur", label: "Retur" },
    { href: "/bagging", label: "Bagging" },
    { href: "/stok", label: "Stok" },
    { href: "/rekap", label: "Rekap" },
    { href: "/tarif", label: "Tarif" },
  ],
  sprinter: [
    { href: "/beranda", label: "Beranda" },
    { href: "/kas", label: "Kas" },
    { href: "/retur", label: "Retur" },
    { href: "/bagging", label: "Bagging" },
    { href: "/stok", label: "Stok" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Kosong di halaman login (proxy tidak mengisi x-peran di sana) → tanpa menu.
  const peran = await ambilPeran();
  return (
    <html lang="id" className={huruf.variable}>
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
