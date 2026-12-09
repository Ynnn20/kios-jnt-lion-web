import { createHmac, timingSafeEqual } from "node:crypto";

export type Peran = "owner" | "sprinter";
type Akun = { peran: Peran; user?: string; pass?: string };

const sama = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// Cocokkan username & password dengan akun di env. Akun yang env-nya kosong tidak bisa login (fail closed).
// Owner dicek duluan supaya kalau env-nya sama, yang menang owner.
export function cekLogin(user: string, pass: string, akun: Akun[]): Peran | null {
  return akun.find((a) => a.user && a.pass && sama(user, a.user) && sama(pass, a.pass))?.peran ?? null;
}

// Sesi = "peran.kadaluarsa.tandatangan". Tanpa rahasia, sesi tidak bisa dibuat maupun dibaca.
export const NAMA_COOKIE = "sesi";
export const LAMA_SESI_DETIK = 30 * 24 * 3600;

const tandatangan = (isi: string, rahasia: string) => createHmac("sha256", rahasia).update(isi).digest("base64url");

export function buatSesi(peran: Peran, rahasia: string, sekarang = Date.now()) {
  if (!rahasia) throw new Error("Rahasia sesi kosong");
  const isi = `${peran}.${Math.floor(sekarang / 1000) + LAMA_SESI_DETIK}`;
  return `${isi}.${tandatangan(isi, rahasia)}`;
}

export function bacaSesi(nilai: string | undefined, rahasia: string, sekarang = Date.now()): Peran | null {
  if (!nilai || !rahasia) return null;
  const [peran, exp, ttd] = nilai.split(".");
  if (peran !== "owner" && peran !== "sprinter") return null;
  if (!ttd || !sama(ttd, tandatangan(`${peran}.${exp}`, rahasia))) return null;
  if (!(Number(exp) * 1000 > sekarang)) return null;
  return peran;
}

// Halaman yang boleh dibuka sprinter (Gandi & Reno). Sisanya khusus owner.
const UNTUK_SPRINTER = ["/beranda", "/kas", "/retur", "/stok", "/bagging", "/bagging/proses", "/icon.svg"];

export const bolehBuka = (peran: Peran, path: string) => peran === "owner" || UNTUK_SPRINTER.includes(path);

export const beranda = (peran: Peran) => (peran === "owner" ? "/" : "/beranda");

// shortcut: satu akun bersama per peran & tanpa batas percobaan login; ganti ke Supabase Auth kalau tiap karyawan perlu akun sendiri
export const akunEnv = (): Akun[] => [
  { peran: "owner", user: process.env.APP_USER, pass: process.env.APP_PASSWORD },
  { peran: "sprinter", user: process.env.SPRINTER_USER, pass: process.env.SPRINTER_PASSWORD },
];

// Kunci tanda tangan sesi: service key (rahasia kuat) + kedua password, jadi ganti password = semua sesi lama batal.
export const rahasiaSesi = () =>
  process.env.SUPABASE_SERVICE_ROLE_KEY
    ? [process.env.SUPABASE_SERVICE_ROLE_KEY, process.env.APP_PASSWORD, process.env.SPRINTER_PASSWORD].join("|")
    : "";
