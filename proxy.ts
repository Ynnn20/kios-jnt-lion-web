import { NextResponse, type NextRequest } from "next/server";
import { bacaSesi, beranda, bolehBuka, NAMA_COOKIE, rahasiaSesi } from "@/lib/auth";

// Login lewat cookie sesi (dibuat di app/login). Tanpa sesi sah → ke /login.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/icon.svg") return NextResponse.next(); // logo dipakai juga di halaman login

  const peran = bacaSesi(request.cookies.get(NAMA_COOKIE)?.value, rahasiaSesi());
  // x-peran selalu dihapus/ditimpa di sini, jadi tidak bisa dipalsukan dari browser.
  const headers = new Headers(request.headers);
  headers.delete("x-peran");

  if (path === "/login") {
    if (peran && request.method === "GET") return NextResponse.redirect(new URL(beranda(peran), request.url));
    return NextResponse.next({ request: { headers } });
  }
  if (!peran) {
    const url = new URL("/login", request.url);
    if (path !== "/") url.searchParams.set("ke", path);
    return NextResponse.redirect(url);
  }
  if (!bolehBuka(peran, path)) return NextResponse.redirect(new URL(beranda(peran), request.url));

  headers.set("x-peran", peran);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|pindai/|favicon.ico).*)"],
};
