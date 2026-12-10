import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // File pembaca resi besar & tidak berubah (nama folder memuat versi): simpan lama di HP.
  headers: async () => [{ source: "/pindai/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }],
};

export default nextConfig;
