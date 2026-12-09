import { revalidatePath } from "next/cache";
import { db, hariIni, rupiah } from "@/lib/db";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

const PILIHAN = {
  jenis: ["masuk", "keluar"],
  layanan: ["jnt", "lion", "umum"],
  metode: ["tunai", "qris"],
} as const;

async function simpan(form: FormData) {
  "use server";
  const pilih = (k: keyof typeof PILIHAN) => {
    const v = String(form.get(k));
    if (!(PILIHAN[k] as readonly string[]).includes(v)) throw new Error(`Isian ${k} tidak valid`);
    return v;
  };
  const nominal = Number(form.get("nominal"));
  if (!(nominal > 0)) throw new Error("Nominal harus lebih dari 0");
  const { error } = await db.from("kas_harian").insert({
    jenis: pilih("jenis"),
    layanan: pilih("layanan"),
    metode: pilih("metode"),
    nominal,
    catatan: String(form.get("catatan") ?? "").slice(0, 200) || null,
    dicatat_oleh: String(form.get("oleh") ?? "").slice(0, 50) || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/kas");
}

export default async function Kas() {
  const tgl = hariIni();
  const { data, error } = await db
    .from("kas_harian")
    .select("id, jenis, layanan, metode, nominal, catatan, dicatat_oleh")
    .eq("tanggal", tgl)
    .order("dicatat_at");
  if (error) return <p className="error">Gagal ambil data: {error.message} (sudah jalankan migration kas_harian?)</p>;

  const total = (jenis: string) => data.filter((r) => r.jenis === jenis).reduce((s, r) => s + Number(r.nominal), 0);

  return (
    <>
      <h1>Kas Harian {tgl}</h1>
      <form action={simpan}>
        <select name="jenis" aria-label="Jenis">
          <option value="masuk">Uang masuk</option>
          <option value="keluar">Pengeluaran</option>
        </select>
        <select name="layanan" aria-label="Layanan">
          <option value="jnt">J&T</option>
          <option value="lion">Lion Parcel</option>
          <option value="umum">Umum (karung, lakban, dll)</option>
        </select>
        <select name="metode" aria-label="Metode">
          <option value="tunai">Tunai</option>
          <option value="qris">QRIS</option>
        </select>
        <input name="nominal" type="number" min="1" required placeholder="Nominal (Rp)" aria-label="Nominal" />
        <input name="catatan" placeholder="Catatan (opsional)" aria-label="Catatan" />
        <input name="oleh" placeholder="Dicatat oleh (Gandi / Reno)" aria-label="Dicatat oleh" />
        <button type="submit">Simpan</button>
      </form>
      <p>
        Masuk: <b>{rupiah(total("masuk"))}</b> · Keluar: <b>{rupiah(total("keluar"))}</b>
      </p>
      <table>
        <thead>
          <tr><th>Jenis</th><th>Layanan</th><th>Metode</th><th>Nominal</th><th>Catatan</th></tr>
        </thead>
        <tbody>
          {data.map((r) => (
            <tr key={r.id}>
              <td>{r.jenis}</td><td>{r.layanan}</td><td>{r.metode}</td>
              <td>{rupiah(r.nominal)}</td><td>{[r.catatan, r.dicatat_oleh].filter(Boolean).join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
