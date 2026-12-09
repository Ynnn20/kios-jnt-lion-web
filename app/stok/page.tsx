import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { ambilPeran } from "@/lib/peran";
import { BarangBaru, DaftarStok } from "./daftar";
import { STATUS, type Status } from "./status";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

// Semua aksi mengembalikan pesan kesalahan, atau null kalau berhasil.
const segarkan = () => {
  revalidatePath("/stok");
  revalidatePath("/");
  return null;
};

async function ubahStatus(id: number, status: Status): Promise<string | null> {
  "use server";
  const peran = await ambilPeran();
  if (!peran) return "Belum login. Muat ulang halaman.";
  if (!Number.isInteger(id) || !STATUS.includes(status)) return "Status tidak valid";
  const { data, error } = await db
    .from("stok_kios")
    .update({ status, diubah_oleh: peran, diubah_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return `Gagal menyimpan: ${error.message}`;
  if (!data.length) return "Barang sudah dihapus. Muat ulang halaman.";
  return segarkan();
}

async function tambah(nama: string): Promise<string | null> {
  "use server";
  if ((await ambilPeran()) !== "owner") return "Hanya owner yang boleh menambah barang";
  const rapi = String(nama).trim().replace(/\s+/g, " ");
  if (!rapi || rapi.length > 60) return "Nama barang harus 1–60 huruf";
  const { error } = await db.from("stok_kios").insert({ nama: rapi });
  if (error) return error.code === "23505" ? `${rapi} sudah ada di daftar` : `Gagal menyimpan: ${error.message}`;
  return segarkan();
}

async function hapus(id: number): Promise<string | null> {
  "use server";
  if ((await ambilPeran()) !== "owner") return "Hanya owner yang boleh menghapus barang";
  if (!Number.isInteger(id)) return "Barang tidak valid";
  const { error } = await db.from("stok_kios").delete().eq("id", id);
  if (error) return `Gagal menghapus: ${error.message}`;
  return segarkan();
}

const waktu = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));

export default async function Stok() {
  const { data, error } = await db.from("stok_kios").select("id, nama, status, diubah_oleh, diubah_at").order("id");
  if (error) return <p className="error">Gagal ambil data: {error.message}</p>;
  const owner = (await ambilPeran()) === "owner";

  return (
    <>
      <h1>Stok Operasional</h1>
      <p className="sub">Tekan kondisi barangnya. Yang menipis atau habis muncul di dashboard owner.</p>
      <DaftarStok
        barang={data.map((b) => ({
          id: b.id as number,
          nama: b.nama as string,
          status: b.diubah_at ? (b.status as Status) : null,
          info: b.diubah_at ? `${waktu(b.diubah_at)} · ${b.diubah_oleh}` : "Belum pernah dicek",
        }))}
        ubahStatus={ubahStatus}
        hapus={owner ? hapus : undefined}
      />
      {owner && <BarangBaru tambah={tambah} />}
    </>
  );
}
