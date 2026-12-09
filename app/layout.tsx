import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kios J&T & Lion",
  description: "Dashboard harian MDP J&T Cilangkap Raya & Pos Lion Parcel",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body>
        <nav>
          <Link href="/" className="brand">Kios J&T · Lion</Link>
          <Link href="/">Dashboard</Link>
          <Link href="/kas">Kas Harian</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
