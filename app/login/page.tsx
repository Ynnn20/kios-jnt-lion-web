import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { akunEnv, beranda, bolehBuka, buatSesi, cekLogin, LAMA_SESI_DETIK, NAMA_COOKIE, rahasiaSesi } from "@/lib/auth";

export const metadata = { title: "Masuk · Kios J&T & Lion" };

async function masuk(form: FormData) {
  "use server";
  const ke = String(form.get("ke") ?? "");
  const peran = cekLogin(String(form.get("user") ?? "").trim(), String(form.get("pass") ?? ""), akunEnv());
  if (!peran) redirect(`/login?salah=1${ke ? `&ke=${encodeURIComponent(ke)}` : ""}`);
  (await cookies()).set(NAMA_COOKIE, buatSesi(peran, rahasiaSesi()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: LAMA_SESI_DETIK,
  });
  // Hanya balik ke halaman internal yang boleh dibuka peran ini.
  redirect(ke.startsWith("/") && !ke.startsWith("//") && bolehBuka(peran, ke) ? ke : beranda(peran));
}

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { salah, ke } = await searchParams;
  return (
    <div className="login">
      <form action={masuk}>
        <div className="login-kepala penuh">
          <svg viewBox="0 0 32 32" width="48" height="48" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#b3262c" />
            <path d="M16 6l10 5v10l-10 5-10-5V11zM6 11l10 5 10-5M16 16v10M11 8.5l10 5v4" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <h1>Kios J&T · Lion</h1>
          <p className="sub">Masuk untuk melanjutkan</p>
        </div>
        {salah && <p className="error penuh" role="alert">Username atau password salah.</p>}
        <input type="hidden" name="ke" value={typeof ke === "string" ? ke : ""} />
        <label className="penuh">
          Username
          <input name="user" autoComplete="username" autoCapitalize="none" required autoFocus />
        </label>
        <label className="penuh">
          Password
          <input name="pass" type="password" autoComplete="current-password" required />
        </label>
        <button type="submit" className="penuh">Masuk</button>
      </form>
    </div>
  );
}
