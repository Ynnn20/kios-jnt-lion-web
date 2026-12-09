"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NAMA_COOKIE } from "@/lib/auth";

export async function keluar() {
  (await cookies()).delete(NAMA_COOKIE);
  redirect("/login");
}
