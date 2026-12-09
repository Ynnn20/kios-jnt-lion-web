import { db, hariIni, rupiah } from "@/lib/db";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

type Rekap = { tanggal: string; pesan: string; terkirim_at: string | null; tagihan?: number | null };

export default async function Dashboard() {
  const tgl = hariIni();
  const [tunggak, vip, jnt, lion] = await Promise.all([
    db.rpc("jnt_tunggakan", { p_tanggal: tgl }).single(),
    db.rpc("jnt_vip_bulan", { p_tanggal: tgl }).single(),
    db.from("rekap_jnt").select("tanggal, pesan, terkirim_at, tagihan").order("tanggal", { ascending: false }).limit(7),
    db.from("rekap_lion").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
  ]);
  const error = tunggak.error || vip.error || jnt.error || lion.error;
  if (error) return <p className="error">Gagal ambil data: {error.message}</p>;

  const t = tunggak.data as { tunggakan: number; hari: number; sejak: string | null; setor_terakhir: string | null };
  const v = vip.data as { vip_bulan: number; vip_lalu: number };
  const tagihanHariIni = (jnt.data as Rekap[]).find((r) => r.tanggal === tgl)?.tagihan ?? 0;

  return (
    <>
      <h1>Dashboard {tgl}</h1>
      <div className="cards">
        <div className="card">
          <small>PP_CASH belum disetor</small>
          <b>{rupiah(Number(t.tunggakan) + Number(tagihanHariIni))}</b>
          <small>
            {t.sejak ? `sejak ${t.sejak}` : "tidak ada tunggakan"} · setor terakhir {t.setor_terakhir ?? "-"}
          </small>
        </div>
        <div className="card">
          <small>Setor VIP belum disetor</small>
          <b>{rupiah(Number(v.vip_bulan) + Number(v.vip_lalu))}</b>
          <small>belum termasuk VIP hari ini</small>
        </div>
      </div>
      <RekapList judul="Rekap J&T" rows={jnt.data as Rekap[]} />
      <RekapList judul="Rekap Lion Parcel" rows={lion.data as Rekap[]} />
    </>
  );
}

function RekapList({ judul, rows }: { judul: string; rows: Rekap[] }) {
  return (
    <>
      <h2>{judul}</h2>
      {rows.length === 0 && <p>Belum ada rekap.</p>}
      {rows.map((r) => (
        <details key={r.tanggal}>
          <summary>
            {r.tanggal} {r.terkirim_at ? "✅ WA terkirim" : "⏳ belum terkirim"}
          </summary>
          <pre>{r.pesan}</pre>
        </details>
      ))}
    </>
  );
}
