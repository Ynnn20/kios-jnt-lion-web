import { NextResponse, type NextRequest } from "next/server";
import { isAuthorized } from "@/lib/auth";

// shortcut: satu password bersama untuk semua orang; ganti ke Supabase Auth kalau tiap karyawan perlu login sendiri
export function proxy(request: NextRequest) {
  if (isAuthorized(request.headers.get("authorization"), process.env.APP_USER, process.env.APP_PASSWORD)) {
    return NextResponse.next();
  }
  return new NextResponse("Butuh login", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Kios J&T Lion"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
