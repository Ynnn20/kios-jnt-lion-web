import type { Metadata, Viewport } from "next";
import Nav from "./nav";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
