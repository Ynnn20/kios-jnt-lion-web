import { revalidatePath } from "next/cache";
import { db, rupiah, tanggalId } from "@/lib/db";
import { ambilPeran } from "@/lib/peran";
import { nomorWa, rapikanNomor } from "@/lib/retur";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

// retur_paket diisi tugas rekap otomatis (hanya dibaca). Status kios & seller disimpan di retur_kios.
async function resiValid(form: FormData) {
  const no_resi = String(form.get("no_resi") ?? "");
  const { count, error } = await db.from("retur_paket").select("no_resi", { count: "exact", head: true }).eq("no_resi", no_resi);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("Resi retur tidak ditemukan");
  return no_resi;
}

async function simpan(baris: Record<string, string | null>) {
  const peran = await ambilPeran();
  if (!peran) throw new Error("Belum login");
  const { error } = await db
    .from("retur_kios")
    .upsert({ ...baris, diubah_oleh: peran, diubah_at: new Date().toISOString() }, { onConflict: "no_resi" });
  if (error) throw new Error(error.message);
  revalidatePath("/retur");
}

async function tandaiDiKios(form: FormData) {
  "use server";
  const no_resi = await resiValid(form);
  await simpan({ no_resi, sudah_di_kios_at: form.get("di_kios") === "1" ? new Date().toISOString() : null });
}

async function simpanSeller(form: FormData) {
  "use server";
  const no_resi = await resiValid(form);
  const nama_seller = String(form.get("nama_seller") ?? "").trim().slice(0, 100) || null;
  await simpan({ no_resi, nama_seller, no_seller: rapikanNomor(String(form.get("no_seller") ?? "")) });
}

const jamWib = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));

type Kios = { no_resi: string; sudah_di_kios_at: string | null; nama_seller: string | null; no_seller: string | null };

export default async function Retur() {
  const { data, error } = await db
    .from("retur_paket")
    .select("no_resi, layanan, tgl_kirim, tujuan, cod, info, tgl_retur")
    .order("tgl_retur", { ascending: false, nullsFirst: true })
    .limit(100);
  if (error) return <p className="error">Gagal ambil data: {error.message}</p>;
  const kios = await db
    .from("retur_kios")
    .select("no_resi, sudah_di_kios_at, nama_seller, no_seller")
    .in("no_resi", data.map((r) => r.no_resi));
  if (kios.error) return <p className="error">Gagal ambil data: {kios.error.message}</p>;
  const status = new Map((kios.data as Kios[]).map((k) => [k.no_resi, k]));
  const belum = data.filter((r) => !status.get(r.no_resi)?.sudah_di_kios_at).length;

  return (
    <>
      <h1>Retur Paket</h1>
      <p className="sub">
        {data.length} paket · <b>{belum} belum di kios</b>
      </p>
      {data.length === 0 && <p className="kosong">Belum ada paket retur.</p>}
      <ul className="daftar">
        {data.map((r) => {
          const k = status.get(r.no_resi);
          return (
            <li key={r.no_resi}>
              <div className="baris">
                <span>
                  <b className="resi">{r.no_resi}</b>
                  <small>
                    {r.layanan === "lion" ? "Lion" : "J&T"} · {r.tujuan ?? "-"}
                    {Number(r.cod) > 0 && ` · COD ${rupiah(r.cod)}`}
                  </small>
                </span>
                <span className={`badge ${r.tgl_retur ? "ok" : "tunggu"}`}>
                  {r.tgl_retur ? `Retur ${tanggalId(r.tgl_retur)}` : "Proses retur"}
                </span>
              </div>
              <small className="catatan">
                {r.tgl_kirim && `Dikirim ${tanggalId(r.tgl_kirim)}`}
                {r.info && ` · ${r.info}`}
              </small>

              {(k?.nama_seller || k?.no_seller) && (
                <p className="seller">
                  Seller: <b>{k.nama_seller ?? "-"}</b>
                  {k.no_seller && (
                    <>
                      {" · "}
                      <a href={`https://wa.me/${nomorWa(k.no_seller)}`} target="_blank" rel="noreferrer">
                        {k.no_seller}
                      </a>
                    </>
                  )}
                </p>
              )}

              <form action={tandaiDiKios} className="status-kios">
                <input type="hidden" name="no_resi" value={r.no_resi} />
                {k?.sudah_di_kios_at ? (
                  <>
                    <span className="badge ok">✓ Di kios sejak {jamWib(k.sudah_di_kios_at)}</span>
                    <input type="hidden" name="di_kios" value="0" />
                    <button type="submit" className="sekunder">Batalkan</button>
                  </>
                ) : (
                  <>
                    <input type="hidden" name="di_kios" value="1" />
                    <button type="submit">Paket sudah di kios</button>
                  </>
                )}
              </form>

              <details className="ubah">
                <summary>{k?.nama_seller || k?.no_seller ? "Ubah data seller" : "Isi data seller"}</summary>
                <form action={simpanSeller}>
                  <input type="hidden" name="no_resi" value={r.no_resi} />
                  <label className="penuh">
                    Nama seller
                    <input name="nama_seller" defaultValue={k?.nama_seller ?? ""} maxLength={100} />
                  </label>
                  <label className="penuh">
                    Nomor seller (WA)
                    <input name="no_seller" type="tel" inputMode="tel" defaultValue={k?.no_seller ?? ""} placeholder="08xxxxxxxxxx" pattern="\+?[0-9\s\-\(\)\.]{8,20}" title="Nomor HP, contoh 081234567890" />
                  </label>
                  <button type="submit" className="penuh">Simpan seller</button>
                </form>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
