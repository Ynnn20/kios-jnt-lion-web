import { revalidatePath } from "next/cache";
import { belumDisetor, db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { ambilPeran } from "@/lib/peran";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

const JENIS: Record<string, string> = { pp_cash: "PP_CASH ke bang Baron", vip: "Setor VIP" };

async function catat(form: FormData) {
  "use server";
  // proxy.ts sudah menolak sprinter, dicek lagi karena ini menulis data uang.
  if ((await ambilPeran()) !== "owner") throw new Error("Hanya owner yang boleh mencatat setoran");
  const jenis = String(form.get("jenis"));
  if (!(jenis in JENIS)) throw new Error("Jenis setoran tidak valid");
  const jumlah = Number(form.get("jumlah"));
  if (!Number.isFinite(jumlah) || jumlah <= 0) throw new Error("Jumlah harus lebih dari 0");
  const tanggal = String(form.get("tanggal"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || tanggal > hariIni()) throw new Error("Tanggal setor tidak valid");

  // Tombol tertekan dua kali → jangan tercatat dobel.
  const dobel = await db
    .from("jnt_setoran")
    .select("id", { count: "exact", head: true })
    .match({ jenis, jumlah, tanggal_setor: tanggal })
    .gte("dicatat_at", new Date(Date.now() - 2 * 60_000).toISOString());
  if (dobel.error) throw new Error(dobel.error.message);
  if (!dobel.count) {
    const catatan = [String(form.get("catatan") ?? "").trim().slice(0, 200), "dicatat owner via web"].filter(Boolean).join(" · ");
    const { error } = await db.from("jnt_setoran").insert({ jenis, jumlah, tanggal_setor: tanggal, catatan });
    if (error) throw new Error(error.message);
  }
  revalidatePath("/setor");
  revalidatePath("/");
}

type Riwayat = { key: string; tanggal: string; judul: string; jumlah: number | null; catatan: string | null };

export default async function Setor() {
  const tgl = hariIni();
  const [belum, setoran, lunas] = await Promise.all([
    belumDisetor().catch((e: Error) => e),
    db.from("jnt_setoran").select("id, tanggal_setor, jenis, jumlah, catatan").order("tanggal_setor", { ascending: false }).order("id", { ascending: false }).limit(50),
    db.from("jnt_setor").select("sampai_tanggal, catatan").order("sampai_tanggal", { ascending: false }).limit(20),
  ]);
  if (belum instanceof Error || setoran.error || lunas.error) {
    const pesan = belum instanceof Error ? belum.message : (setoran.error ?? lunas.error)!.message;
    return <p className="error">Gagal ambil data: {pesan}</p>;
  }

  const riwayat: Riwayat[] = [
    ...setoran.data.map((s) => ({
      key: `s${s.id}`,
      tanggal: s.tanggal_setor,
      judul: JENIS[s.jenis] ?? s.jenis,
      jumlah: Number(s.jumlah),
      catatan: s.catatan,
    })),
    ...lunas.data.map((l) => ({
      key: `l${l.sampai_tanggal}`,
      tanggal: l.sampai_tanggal,
      judul: `PP_CASH lunas s/d ${tanggalId(l.sampai_tanggal)}`,
      jumlah: null,
      catatan: l.catatan,
    })),
  ].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  return (
    <>
      <h1>Setoran</h1>
      <p className="sub">{tanggalId(tgl)}</p>
      <div className="cards">
        <div className={`card ${belum.ppCash > 0 ? "merah" : "hijau"}`}>
          <div className="label">PP_CASH belum disetor</div>
          <b>{rupiah(belum.ppCash)}</b>
          <small>{belum.sejak ? `sejak ${tanggalId(belum.sejak)}` : "lunas"}</small>
        </div>
        <div className="card">
          <div className="label">Setor VIP belum disetor</div>
          <b>{rupiah(belum.vip)}</b>
        </div>
      </div>

      <div className="dua-kolom">
        <section>
          <h2>Catat sudah setor</h2>
          <form action={catat}>
            <label className="penuh">
              Jenis
              <select name="jenis">
                {Object.entries(JENIS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label className="penuh">
              Jumlah disetor (Rp)
              <input name="jumlah" type="number" inputMode="numeric" min="1" required placeholder="0" />
            </label>
            <label className="penuh">
              Tanggal setor
              <input name="tanggal" type="date" defaultValue={tgl} max={tgl} required />
            </label>
            <label className="penuh">
              Catatan
              <input name="catatan" placeholder="opsional, mis. tagihan 1–7 Des" />
            </label>
            <button type="submit" className="penuh">Simpan setoran</button>
          </form>
        </section>

        <section>
          <h2>Riwayat setoran</h2>
          {riwayat.length === 0 && <p className="kosong">Belum ada setoran.</p>}
          <ul className="daftar">
            {riwayat.map((r) => (
              <li key={r.key}>
                <div className="baris">
                  <span>
                    <b>{r.judul}</b>
                    <small>{tanggalId(r.tanggal)}</small>
                  </span>
                  {r.jumlah !== null && <span className="angka masuk">{rupiah(r.jumlah)}</span>}
                </div>
                {r.catatan && <small className="catatan">{r.catatan}</small>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
