// Cek header HTTP Basic Auth. Tanpa APP_USER/APP_PASSWORD di env, semua ditolak (fail closed).
export function isAuthorized(header: string | null, user?: string, pass?: string): boolean {
  if (!user || !pass || !header?.startsWith("Basic ")) return false;
  try {
    return atob(header.slice(6)) === `${user}:${pass}`;
  } catch {
    return false; // base64 rusak
  }
}
