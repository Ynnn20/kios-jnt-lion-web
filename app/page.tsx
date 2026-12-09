import Link from "next/link";
import { belumDisetor, db, hariIni, rupiah, tanggalId } from "@/lib/db";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

type Rekap = { tanggal: string; pesan: string; terkirim_at: string | null };

export default async function Dashboard() {
  const tgl = hariIni();
  const [setor, jnt, lion] = await Promise.all([
    belumDisetor().catch((e: Error) => e),
    db.from("rekap_jnt").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
    db.from("rekap_lion").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
  ]);
  if (setor instanceof Error || jnt.error || lion.error) {
    const pesan = setor instanceof Error ? setor.message : (jnt.error ?? lion.error)!.message;
    return <p className="error">Gagal ambil data: {pesan}</p>;
  }

  return (
    <>
      <h1>Dashboard</h1>
      <p className="sub">{tanggalId(tgl)}</p>
      <div className="cards">
        <div className={`card ${setor.ppCash > 0 ? "merah" : "hijau"}`}>
          <div className="label">PP_CASH belum disetor</div>
          <b>{rupiah(setor.ppCash)}</b>
          <small>
            {setor.sejak ? `sejak ${tanggalId(setor.sejak)}` : "tidak ada tunggakan"} · setor terakhir{" "}
            {setor.setorTerakhir ? tanggalId(setor.setorTerakhir) : "-"}
          </small>
        </div>
        <div className="card">
          <div className="label">Setor VIP belum disetor</div>
          <b>{rupiah(setor.vip)}</b>
          <small>setor terakhir {setor.setorVipTerakhir ? tanggalId(setor.setorVipTerakhir) : "-"}</small>
        </div>
      </div>
      <p className="aksi">
        <Link href="/setor" className="tombol">Catat setoran →</Link>
      </p>
      <RekapList judul="Rekap J&T" rows={jnt.data as Rekap[]} />
      <RekapList judul="Rekap Lion Parcel" rows={lion.data as Rekap[]} />
    </>
  );
}

function RekapList({ judul, rows }: { judul: string; rows: Rekap[] }) {
  return (
    <>
      <h2>{judul}</h2>
      {rows.length === 0 && <p className="kosong">Belum ada rekap.</p>}
      {rows.map((r) => (
        <details key={r.tanggal}>
          <summary>
            {tanggalId(r.tanggal)}
            <span className={`badge ${r.terkirim_at ? "ok" : "tunggu"}`}>
              {r.terkirim_at ? "✓ WA terkirim" : "Belum terkirim"}
            </span>
          </summary>
          <pre>{r.pesan}</pre>
        </details>
      ))}
    </>
  );
}
