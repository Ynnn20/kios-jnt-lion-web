import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { ambilPeran } from "@/lib/peran";
import { DAFTAR_TARIF } from "@/lib/tarif";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

// 0.35 → 35 (tanpa sisa pembulatan float seperti 35.00000000000001)
const kePersen = (x: number) => Math.round(x * 10000) / 100;

async function simpan(form: FormData) {
  "use server";
  // proxy.ts sudah membatasi /tarif untuk owner; dicek lagi karena ini mengubah hitungan uang.
  if ((await ambilPeran()) !== "owner") throw new Error("Hanya owner yang boleh mengubah tarif");
  const baru = DAFTAR_TARIF.map((d) => {
    const teks = String(form.get(d.kunci) ?? "").replace(",", ".").trim();
    const n = Number(teks);
    const maks = d.jenis === "persen" ? 100 : 100_000;
    if (teks === "" || !Number.isFinite(n) || n < 0 || n > maks) throw new Error(`Nilai ${d.kunci} harus 0–${maks}`);
    return { kunci: d.kunci, nilai: d.jenis === "persen" ? n / 100 : n };
  });
  const { data, error } = await db.from("tarif_rekap").select("kunci, nilai");
  if (error) throw new Error(error.message);
  const lama = new Map(data.map((r) => [r.kunci as string, Number(r.nilai)]));
  // Hanya baris yang berubah diperbarui, supaya "terakhir diubah" tetap jujur.
  for (const b of baru.filter((b) => lama.get(b.kunci) !== b.nilai)) {
    const { error: e } = await db
      .from("tarif_rekap")
      .update({ nilai: b.nilai, diubah_at: new Date().toISOString(), diubah_oleh: "owner (web)" })
      .eq("kunci", b.kunci);
    if (e) throw new Error(e.message);
  }
  revalidatePath("/tarif");
}

export default async function Tarif() {
  const { data, error } = await db.from("tarif_rekap").select("kunci, nilai, label, diubah_at, diubah_oleh");
  if (error) return <p className="error">Gagal ambil tarif: {error.message} (sudah jalankan migration tarif_rekap?)</p>;
  const baris = new Map(data.map((r) => [r.kunci as string, r]));
  const n = (k: string) => Number(baris.get(k)?.nilai ?? 0);
  const waktu = (iso: string) =>
    new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <>
      <h1>Tarif Komisi J&T</h1>
      <p className="sub">Dipakai untuk menghitung CB dan setor VIP di rekap J&T.</p>
      <div className="dua-kolom">
        <section>
          <h2>Ubah tarif</h2>
          <form action={simpan}>
            {DAFTAR_TARIF.map((d) => {
              const r = baris.get(d.kunci);
              const persen = d.jenis === "persen";
              return (
                <label key={d.kunci} className="penuh">
                  {r?.label ?? d.kunci}
                  <span className="isian-satuan">
                    {!persen && <span>Rp</span>}
                    <input
                      name={d.kunci}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={persen ? 100 : 100000}
                      step={persen ? 0.01 : 1}
                      required
                      defaultValue={persen ? kePersen(n(d.kunci)) : n(d.kunci)}
                    />
                    {persen && <span>%</span>}
                  </span>
                  {r?.diubah_at && <small>Terakhir diubah {waktu(r.diubah_at)} · {r.diubah_oleh ?? "-"}</small>}
                </label>
              );
            })}
            <button type="submit" className="penuh">Simpan tarif</button>
          </form>
        </section>
        <section>
          <h2>Hasil hitungan</h2>
          <ul className="daftar">
            <li>
              <b>Setor VIP</b>
              <small className="catatan">
                {kePersen(1 - n("cb_vip"))}% harga standar + asuransi · resi HBO {kePersen(1 - n("cb_vip_hbo"))}% + asuransi
              </small>
            </li>
            <li>
              <b>CB VIP</b>
              <small className="catatan">
                {kePersen(n("cb_vip"))}% harga standar · resi HBO {kePersen(n("cb_vip_hbo"))}%
              </small>
            </li>
            <li>
              <b>CB loket</b>
              <small className="catatan">
                APP & YOYI {kePersen(n("cb_app"))}% · JMS {kePersen(n("cb_jms"))}% dari biaya kirim
              </small>
            </li>
          </ul>
          <p className="peringatan">
            Rekap manual di web langsung memakai tarif ini. Rekap otomatis malam baru ikut setelah skrip rekap_jnt.py di Project
            claude.ai dibuat membaca tabel tarif_rekap. Rekap yang sudah tersimpan tidak berubah.
          </p>
        </section>
      </div>
    </>
  );
}
