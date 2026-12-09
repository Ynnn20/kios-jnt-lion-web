import { revalidatePath } from "next/cache";
import Link from "next/link";
import { db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { rapikanResi } from "@/lib/kas";
import { ambilPeran } from "@/lib/peran";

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
    no_resi: rapikanResi(String(form.get("no_resi") ?? "")),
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
    .select("id, jenis, layanan, metode, nominal, no_resi, catatan, dicatat_oleh")
    .eq("tanggal", tgl)
    .order("dicatat_at");
  if (error) return <p className="error">Gagal ambil data: {error.message} (sudah jalankan migration kas_harian?)</p>;

  const total = (jenis: string) => data.filter((r) => r.jenis === jenis).reduce((s, r) => s + Number(r.nominal), 0);

  const LAYANAN = { jnt: "J&T", lion: "Lion", umum: "Umum" } as Record<string, string>;
  const owner = (await ambilPeran()) === "owner";

  return (
    <>
      <h1>Kas Harian</h1>
      <p className="sub">{tanggalId(tgl)}</p>
      <div className="cards">
        <div className="card hijau">
          <div className="label">Uang masuk</div>
          <b>{rupiah(total("masuk"))}</b>
        </div>
        <div className="card merah">
          <div className="label">Pengeluaran</div>
          <b>{rupiah(total("keluar"))}</b>
        </div>
      </div>
      {owner && (
        <p className="aksi">
          <Link href="/kas/riwayat" className="tombol">Riwayat & ringkasan bulanan →</Link>
        </p>
      )}

      <div className="dua-kolom">
        <section>
          <h2>Catat transaksi</h2>
          <form action={simpan}>
            <label>
              Jenis
              <select name="jenis">
                <option value="masuk">Uang masuk</option>
                <option value="keluar">Pengeluaran</option>
              </select>
            </label>
            <label>
              Metode
              <select name="metode">
                <option value="tunai">Tunai</option>
                <option value="qris">QRIS</option>
              </select>
            </label>
            <label className="penuh">
              Layanan
              <select name="layanan">
                <option value="jnt">J&T</option>
                <option value="lion">Lion Parcel</option>
                <option value="umum">Umum (karung, lakban, dll)</option>
              </select>
            </label>
            <label className="penuh">
              Nominal (Rp)
              <input name="nominal" type="number" inputMode="numeric" min="1" required placeholder="0" />
            </label>
            <label className="penuh">
              No. resi
              <input
                name="no_resi"
                placeholder="opsional · lebih dari satu: pisah koma"
                autoCapitalize="characters"
                autoComplete="off"
                pattern="[A-Za-z0-9,;\s]*"
                title="Huruf dan angka saja, pisahkan beberapa resi dengan koma"
              />
            </label>
            <label className="penuh">
              Catatan
              <input name="catatan" placeholder="opsional" />
            </label>
            <label className="penuh">
              Dicatat oleh
              <input name="oleh" placeholder="Gandi / Reno" />
            </label>
            <button type="submit" className="penuh">Simpan</button>
          </form>
        </section>

        <section>
          <h2>Transaksi hari ini</h2>
          {data.length === 0 ? (
            <p className="kosong">Belum ada transaksi hari ini.</p>
          ) : (
            <div className="tabel">
              <table>
                <thead>
                  <tr><th>Layanan</th><th>Metode</th><th>Nominal</th><th>No. resi</th><th>Catatan</th></tr>
                </thead>
                <tbody>
                  {data.map((r) => (
                    <tr key={r.id}>
                      <td>{LAYANAN[r.layanan] ?? r.layanan}</td>
                      <td>{r.metode === "qris" ? "QRIS" : "Tunai"}</td>
                      <td className={`angka ${r.jenis}`}>{r.jenis === "keluar" ? "−" : "+"}{rupiah(r.nominal)}</td>
                      <td className="catatan resi">{r.no_resi ?? "-"}</td>
                      <td className="catatan">{[r.catatan, r.dicatat_oleh].filter(Boolean).join(" · ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
