import Link from "next/link";
import { db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { geserBulan, ringkasKas } from "@/lib/kas";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

const LAYANAN: Record<string, string> = { jnt: "J&T", lion: "Lion", umum: "Umum" };

export default async function RiwayatKas({ searchParams }: PageProps<"/kas/riwayat">) {
  const q = (await searchParams).bulan;
  const bulan = typeof q === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(q) ? q : hariIni().slice(0, 7);
  const { data, error } = await db
    .from("kas_harian")
    .select("tanggal, jenis, layanan, metode, nominal")
    .gte("tanggal", `${bulan}-01`)
    .lt("tanggal", `${geserBulan(bulan, 1)}-01`)
    .order("tanggal", { ascending: false });
  if (error) return <p className="error">Gagal ambil data: {error.message}</p>;

  const { total, per, harian } = ringkasKas(data);
  const namaBulan = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${bulan}-01`));
  const selisih = total.masuk - total.keluar;

  return (
    <>
      <h1>Riwayat Kas</h1>
      <div className="bulan">
        <Link href={`?bulan=${geserBulan(bulan, -1)}`} aria-label="Bulan sebelumnya">‹</Link>
        <b>{namaBulan}</b>
        <Link href={`?bulan=${geserBulan(bulan, 1)}`} aria-label="Bulan berikutnya">›</Link>
      </div>
      <div className="cards">
        <div className="card hijau">
          <div className="label">Uang masuk</div>
          <b>{rupiah(total.masuk)}</b>
        </div>
        <div className="card merah">
          <div className="label">Pengeluaran</div>
          <b>{rupiah(total.keluar)}</b>
        </div>
        <div className="card">
          <div className="label">Selisih</div>
          <b className={selisih < 0 ? "keluar" : undefined}>{selisih < 0 ? "−" : ""}{rupiah(Math.abs(selisih))}</b>
        </div>
      </div>

      {data.length === 0 ? (
        <p className="kosong">Belum ada catatan kas di bulan ini.</p>
      ) : (
        <>
          <h2>Per layanan</h2>
          <div className="tabel">
            <table>
              <thead>
                <tr><th>Layanan</th><th>Metode</th><th>Masuk</th><th>Keluar</th></tr>
              </thead>
              <tbody>
                {Object.entries(per).sort().map(([k, v]) => {
                  const [layanan, metode] = k.split(" ");
                  return (
                    <tr key={k}>
                      <td>{LAYANAN[layanan] ?? layanan}</td>
                      <td>{metode === "qris" ? "QRIS" : "Tunai"}</td>
                      <td className="angka masuk">{rupiah(v.masuk)}</td>
                      <td className="angka keluar">{rupiah(v.keluar)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h2>Per hari</h2>
          <div className="tabel">
            <table>
              <thead>
                <tr><th>Tanggal</th><th>Masuk</th><th>Keluar</th></tr>
              </thead>
              <tbody>
                {Object.entries(harian).map(([t, v]) => (
                  <tr key={t}>
                    <td>{tanggalId(t)}</td>
                    <td className="angka masuk">{rupiah(v.masuk)}</td>
                    <td className="angka keluar">{rupiah(v.keluar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
