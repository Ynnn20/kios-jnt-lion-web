import { revalidatePath } from "next/cache";
import Link from "next/link";
import { db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { rapikanResi } from "@/lib/kas";
import { ambilPeran } from "@/lib/peran";
import HapusKas from "./hapus";
import FormKas, { type HasilSimpan } from "./form";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

const PILIHAN = {
  jenis: ["masuk", "keluar"],
  layanan: ["jnt", "lion", "umum"],
  metode: ["tunai", "qris"],
} as const;

// Kesalahan dikembalikan (bukan di-throw) supaya pesannya tampil di form dan isian tidak hilang.
async function simpan(form: FormData): Promise<HasilSimpan> {
  "use server";
  for (const [k, boleh] of Object.entries(PILIHAN)) {
    if (!(boleh as readonly string[]).includes(String(form.get(k)))) return { status: "gagal", pesan: `Isian ${k} tidak valid` };
  }
  const nominal = Number(form.get("nominal"));
  if (!Number.isFinite(nominal) || nominal <= 0) return { status: "gagal", pesan: "Nominal harus lebih dari 0" };
  const kunci = String(form.get("kunci") ?? "");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(kunci)) return { status: "gagal", pesan: "Muat ulang halaman, lalu coba lagi" };
  let no_resi: string | null;
  try {
    no_resi = rapikanResi(String(form.get("no_resi") ?? ""));
  } catch (e) {
    return { status: "gagal", pesan: (e as Error).message };
  }
  const { error } = await db.from("kas_harian").insert({
    jenis: String(form.get("jenis")),
    layanan: String(form.get("layanan")),
    metode: String(form.get("metode")),
    nominal,
    no_resi,
    catatan: String(form.get("catatan") ?? "").slice(0, 200) || null,
    dicatat_oleh: String(form.get("oleh") ?? "").slice(0, 50) || null,
    kunci,
  });
  // 23505 = kunci sudah ada: kiriman ulang dari transaksi yang tadi sudah masuk.
  if (error && error.code !== "23505") return { status: "gagal", pesan: `Gagal menyimpan: ${error.message}. Coba tekan Simpan lagi.` };
  revalidatePath("/kas");
  return { status: error ? "sudah" : "ok" };
}

// Hanya ditandai terhapus: hilang dari daftar & total, tapi owner masih bisa melihatnya di Riwayat kas.
async function hapus(id: number): Promise<string | null> {
  "use server";
  const peran = await ambilPeran();
  if (!peran) return "Belum login";
  if (!Number.isInteger(id)) return "Transaksi tidak valid";
  let q = db.from("kas_harian").update({ dihapus_at: new Date().toISOString(), dihapus_oleh: peran }).eq("id", id).is("dihapus_at", null);
  // Sprinter hanya boleh menghapus transaksi hari ini.
  if (peran !== "owner") q = q.eq("tanggal", hariIni());
  const { data, error } = await q.select("id");
  if (error) return `Gagal menghapus: ${error.message}`;
  revalidatePath("/kas");
  return data.length ? null : "Transaksi sudah dihapus atau bukan transaksi hari ini. Muat ulang halaman.";
}

export default async function Kas() {
  const tgl = hariIni();
  const { data, error } = await db
    .from("kas_harian")
    .select("id, jenis, layanan, metode, nominal, no_resi, catatan, dicatat_oleh")
    .eq("tanggal", tgl)
    .is("dihapus_at", null)
    .order("dicatat_at");
  if (error) return <p className="error">Gagal ambil data: {error.message} (sudah jalankan migration kas_harian?)</p>;

  const total = (jenis: string) => data.filter((r) => r.jenis === jenis).reduce((s, r) => s + Number(r.nominal), 0);

  const LAYANAN = { jnt: "J&T", lion: "Lion", umum: "Umum" } as Record<string, string>;
  const owner = (await ambilPeran()) === "owner";
  // Sprinter melihat sisa uang (masuk − pengeluaran); owner melihat uang masuk apa adanya.
  const masuk = owner ? total("masuk") : total("masuk") - total("keluar");

  return (
    <>
      <h1>Kas Harian</h1>
      <p className="sub">{tanggalId(tgl)}</p>
      <div className="cards">
        <div className="card hijau">
          <div className="label">Uang masuk</div>
          <b className={masuk < 0 ? "keluar" : undefined}>{masuk < 0 ? "−" : ""}{rupiah(Math.abs(masuk))}</b>
          {!owner && <small>Sudah dikurangi pengeluaran</small>}
        </div>
        {owner && (
          <div className="card merah">
            <div className="label">Pengeluaran</div>
            <b>{rupiah(total("keluar"))}</b>
          </div>
        )}
      </div>
      {owner && (
        <p className="aksi">
          <Link href="/kas/riwayat" className="tombol">Riwayat & ringkasan bulanan →</Link>
        </p>
      )}

      <div className="dua-kolom">
        <section>
          <h2>Catat transaksi</h2>
          <FormKas simpan={simpan} />
        </section>

        <section>
          <h2>Transaksi hari ini</h2>
          {data.length === 0 ? (
            <p className="kosong">Belum ada transaksi hari ini.</p>
          ) : (
            <div className="tabel">
              <table>
                <thead>
                  <tr><th>Layanan</th><th>Metode</th><th>Nominal</th><th>No. resi</th><th>Catatan</th><th className="kolom-hapus"><span className="sr">Hapus</span></th></tr>
                </thead>
                <tbody>
                  {data.map((r) => {
                    const nominal = `${r.jenis === "keluar" ? "−" : "+"}${rupiah(r.nominal)}`;
                    return (
                      <tr key={r.id}>
                        <td>{LAYANAN[r.layanan] ?? r.layanan}</td>
                        <td>{r.metode === "qris" ? "QRIS" : "Tunai"}</td>
                        <td className={`angka ${r.jenis}`}>{nominal}</td>
                        <td className="catatan resi">{r.no_resi ?? "-"}</td>
                        <td className="catatan">{[r.catatan, r.dicatat_oleh].filter(Boolean).join(" · ")}</td>
                        <td className="kolom-hapus">
                          <HapusKas hapus={hapus.bind(null, r.id)} judul={`${LAYANAN[r.layanan] ?? r.layanan} ${nominal}`} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
