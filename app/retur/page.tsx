import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { ambilPeran } from "@/lib/peran";
import { langkah, MULAI_AKUN_BARU, nomorWa, rapikanNomor, umurHari, type PaketRetur } from "@/lib/retur";
import DaftarRetur, { type Seller } from "./daftar";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

const KOLOM: Record<string, string> = { di_kios: "sudah_di_kios_at", dihubungi: "dihubungi_at", selesai: "selesai_at" };

// retur_paket diisi tugas rekap otomatis (hanya dibaca). Status & seller disimpan di retur_kios.
// Mengembalikan pesan kesalahan, atau null kalau berhasil.
async function simpan(resi: string[], isi: Record<string, string | null>): Promise<string | null> {
  const peran = await ambilPeran();
  if (!peran) return "Belum login. Muat ulang halaman.";
  const unik = [...new Set(resi)];
  if (unik.length === 0 || unik.length > 100) return "Resi tidak valid";
  const ada = await db.from("retur_paket").select("no_resi", { count: "exact", head: true }).in("no_resi", unik);
  if (ada.error) return `Gagal menyimpan: ${ada.error.message}`;
  if (ada.count !== unik.length) return "Resi retur tidak ditemukan";
  const { error } = await db
    .from("retur_kios")
    .upsert(unik.map((no_resi) => ({ no_resi, ...isi, diubah_oleh: peran, diubah_at: new Date().toISOString() })), { onConflict: "no_resi" });
  if (error) return `Gagal menyimpan: ${error.message}`;
  revalidatePath("/retur");
  return null;
}

// Tandai langkah sudah dilakukan, atau batalkan kalau salah pencet.
async function tandai(resi: string[], ke: string, batal: boolean) {
  "use server";
  if (!Array.isArray(resi) || !Object.hasOwn(KOLOM, ke)) return "Langkah tidak valid";
  return simpan(resi.map(String), { [KOLOM[ke]]: batal ? null : new Date().toISOString() });
}

async function simpanSeller(resi: string, nama: string, nomor: string) {
  "use server";
  let no_seller: string | null;
  try {
    no_seller = rapikanNomor(String(nomor));
  } catch (e) {
    return (e as Error).message;
  }
  return simpan([String(resi)], { nama_seller: String(nama).trim().slice(0, 100) || null, no_seller });
}

const jamWib = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));

type Kios = {
  no_resi: string;
  sudah_di_kios_at: string | null;
  dihubungi_at: string | null;
  selesai_at: string | null;
  nama_seller: string | null;
  no_seller: string | null;
};

export default async function Retur() {
  const [retur, kios] = await Promise.all([
    db
      .from("retur_paket")
      .select("no_resi, layanan, tgl_kirim, tujuan, info, tgl_retur")
      .or(`layanan.neq.jnt,tgl_kirim.is.null,tgl_kirim.gte.${MULAI_AKUN_BARU}`)
      .order("tgl_retur", { ascending: false, nullsFirst: true })
      .limit(500),
    db
      .from("retur_kios")
      .select("no_resi, sudah_di_kios_at, dihubungi_at, selesai_at, nama_seller, no_seller")
      .order("diubah_at", { ascending: false })
      .limit(1000),
  ]);
  if (retur.error || kios.error) return <p className="error">Gagal ambil data: {(retur.error ?? kios.error)!.message}</p>;

  const status = new Map((kios.data as Kios[]).map((k) => [k.no_resi, k]));
  // Seller yang pernah diisi, satu per nomor WA (nama terbaru), untuk dipilih lagi tanpa mengetik.
  const seller = new Map<string, Seller>();
  for (const k of kios.data as Kios[]) {
    if (k.no_seller && !seller.has(nomorWa(k.no_seller))) seller.set(nomorWa(k.no_seller), { nama: k.nama_seller, nomor: k.no_seller });
  }

  const paket: PaketRetur[] = retur.data.map((r) => {
    const k = status.get(r.no_resi);
    const sejak = k?.sudah_di_kios_at ?? r.tgl_retur;
    return {
      resi: r.no_resi,
      layanan: r.layanan === "lion" ? "lion" : "jnt",
      tujuan: r.tujuan,
      info: r.info ?? "",
      langkah: langkah(k),
      sejakKios: k?.sudah_di_kios_at ? jamWib(k.sudah_di_kios_at) : null,
      hari: sejak ? umurHari(sejak) : null,
      nama: k?.nama_seller ?? null,
      nomor: k?.no_seller ?? null,
    };
  });

  return (
    <>
      <h1>Retur Paket</h1>
      <DaftarRetur paket={paket} seller={[...seller.values()]} tandai={tandai} simpanSeller={simpanSeller} />
    </>
  );
}
