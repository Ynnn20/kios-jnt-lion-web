// "0812-3456 7890" → "081234567890". Kosong → null. Bukan nomor HP → error.
export function rapikanNomor(s: string): string | null {
  const n = s.replace(/[\s\-().]/g, "");
  if (!n) return null;
  if (!/^\+?\d{8,15}$/.test(n)) throw new Error("Nomor seller tidak valid (contoh: 081234567890)");
  return n;
}

// Format nomor untuk link wa.me: 08xx → 628xx, +62xx → 62xx.
export const nomorWa = (n: string) => n.replace(/^\+/, "").replace(/^0/, "62");

// Akun MDP J&T baru mulai tanggal ini; retur J&T dari akun lama (dikirim sebelumnya) tidak diurus lagi di web.
export const MULAI_AKUN_BARU = "2026-12-05";

export const LANGKAH = ["belum", "di_kios", "dihubungi", "selesai"] as const;
export type Langkah = (typeof LANGKAH)[number];

type Waktu = { sudah_di_kios_at: string | null; dihubungi_at: string | null; selesai_at: string | null };

export const langkah = (k: Waktu | undefined): Langkah =>
  k?.selesai_at ? "selesai" : k?.dihubungi_at ? "dihubungi" : k?.sudah_di_kios_at ? "di_kios" : "belum";

const tanggalWib = (t: string | number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(t));

// Selisih hari kalender WIB dari `sejak` (tanggal atau jam) sampai sekarang.
export const umurHari = (sejak: string, sekarang = Date.now()) =>
  Math.max(0, Math.round((Date.parse(tanggalWib(sekarang)) - Date.parse(sejak.length === 10 ? sejak : tanggalWib(sejak))) / 864e5));

export type PaketRetur = {
  resi: string;
  layanan: "jnt" | "lion";
  tujuan: string | null;
  info: string;
  langkah: Langkah;
  sejakKios: string | null; // teks jam WIB
  hari: number | null; // hari di kios (kalau sudah datang) atau hari sejak retur (kalau belum)
  nama: string | null;
  nomor: string | null;
};

// Paket satu seller dijadikan satu kelompok (nomor WA yang sama); tanpa nomor = sendiri-sendiri. Yang paling lama di atas.
export function kelompokSeller(paket: PaketRetur[]): PaketRetur[][] {
  const per = new Map<string, PaketRetur[]>();
  for (const p of paket.toSorted((a, b) => (b.hari ?? 0) - (a.hari ?? 0))) {
    const k = p.nomor ? nomorWa(p.nomor) : `resi ${p.resi}`;
    per.set(k, [...(per.get(k) ?? []), p]);
  }
  return [...per.values()];
}

export function pesanWa(paket: PaketRetur[]) {
  const nama = paket[0].nama ? ` ${paket[0].nama}` : "";
  const sebut = (p: PaketRetur) => `${p.resi}${p.tujuan ? ` (tujuan ${p.tujuan})` : ""}`;
  const adaJnt = paket.some((p) => p.layanan === "jnt");
  const adaLion = paket.some((p) => p.layanan === "lion");
  const kios = `kios ${[adaJnt && "J&T", adaLion && "Lion Parcel"].filter(Boolean).join(" & ")} Cilangkap Raya`;
  const isi =
    paket.length === 1
      ? `paket retur ${sebut(paket[0])} sudah ada di ${kios}.`
      : `ada ${paket.length} paket retur di ${kios}:\n${paket.map((p) => `- ${sebut(p)}`).join("\n")}\n`;
  return `Halo Kak${nama}, ${isi}${paket.length === 1 ? " " : ""}Silakan diambil jam 10.00-21.00 ya. Terima kasih 🙏`;
}

// Cari di resi, nama seller, nomor, atau tujuan. Spasi & huruf besar/kecil diabaikan.
export function cocokCari(p: PaketRetur, cari: string) {
  const rapi = (s: string | null) => (s ?? "").toLowerCase().replace(/\s/g, "");
  return [p.resi, p.nama, p.nomor, p.tujuan].some((s) => rapi(s).includes(rapi(cari)));
}
