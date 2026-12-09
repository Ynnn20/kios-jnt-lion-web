import { headers } from "next/headers";
import type { Peran } from "./auth";

// Peran diisi proxy.ts dari login Basic Auth.
export const ambilPeran = async () => (await headers()).get("x-peran") as Peran | null;
