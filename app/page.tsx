import Link from "next/link";
import { belumDisetor, besok, db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { MULAI_PPCASH, ppCashPerMinggu } from "@/lib/ppcash";
import { MULAI_VIP, vipPerBulan } from "@/lib/vip";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

type Rekap = { tanggal: string; pesan: string; terkirim_at: string | null };

export default async function Dashboard() {
  const tgl = hariIni();
  // Sampai hari ini (tanggal < besok), sama dengan belumDisetor().
  const sampai = besok(tgl);
  const [setor, jnt, lion, vipRekap, vipSetor, ppRekap, ppSetor, ppLunas] = await Promise.all([
    belumDisetor().catch((e: Error) => e),
    db.from("rekap_jnt").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
    db.from("rekap_lion").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
    db.from("rekap_jnt").select("tanggal, tagihan_vip").gte("tanggal", MULAI_VIP).lt("tanggal", sampai),
    db.from("jnt_setoran").select("jumlah").eq("jenis", "vip").lt("tanggal_setor", sampai),
    db.from("rekap_jnt").select("tanggal, tagihan").gte("tanggal", MULAI_PPCASH).lt("tanggal", sampai),
    db.from("jnt_setoran").select("tanggal_setor, jumlah").eq("jenis", "pp_cash").lt("tanggal_setor", sampai),
    db.from("jnt_setor").select("sampai_tanggal").lt("sampai_tanggal", sampai).order("sampai_tanggal", { ascending: false }).limit(1),
  ]);
  const gagal = [jnt, lion, vipRekap, vipSetor, ppRekap, ppSetor, ppLunas].find((h) => h.error)?.error;
  if (setor instanceof Error || gagal) {
    return <p className="error">Gagal ambil data: {setor instanceof Error ? setor.message : gagal?.message}</p>;
  }
  const lunasSampai: string | null = ppLunas.data?.[0]?.sampai_tanggal ?? null;
  const ppDisetor = (ppSetor.data ?? [])
    .filter((r) => !lunasSampai || r.tanggal_setor > lunasSampai)
    .reduce((s, r) => s + Number(r.jumlah), 0);
  // 6 minggu terakhir, plus minggu lebih lama yang belum lunas.
  const perMinggu = ppCashPerMinggu(ppRekap.data ?? [], lunasSampai, ppDisetor)
    .reverse()
    .filter((m, i) => i < 6 || m.sisa > 0);
  const perBulan = vipPerBulan(vipRekap.data ?? [], (vipSetor.data ?? []).reduce((s, r) => s + Number(r.jumlah), 0)).reverse();
  const namaBulan = (b: string) => new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${b}-01`));

  // "2026-12-01", "2026-12-06" → "1–6 Des"
  const fmtTgl = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
  const rentangMinggu = (mulai: string, akhir: string) => fmtTgl.formatRange(new Date(mulai), new Date(akhir));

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
          {perMinggu.length > 0 && (
            <details className="per-bulan">
              <summary>Lihat per minggu</summary>
              <table>
                <thead>
                  <tr><th>Minggu</th><th>Tagihan</th><th>Disetor</th><th>Sisa</th></tr>
                </thead>
                <tbody>
                  {perMinggu.map((b) => (
                    <tr key={b.mulai}>
                      <td>{rentangMinggu(b.mulai, b.akhir)}</td>
                      <td className="angka">{rupiah(b.tagihan)}</td>
                      <td className="angka masuk">{rupiah(b.disetor)}</td>
                      <td className={`angka ${b.sisa > 0 ? "keluar" : ""}`}>{rupiah(b.sisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </div>
        <div className="card">
          <div className="label">Setor VIP belum disetor</div>
          <b>{rupiah(setor.vip)}</b>
          <small>setor terakhir {setor.setorVipTerakhir ? tanggalId(setor.setorVipTerakhir) : "-"}</small>
          {perBulan.length > 0 && (
            <details className="per-bulan">
              <summary>Lihat per bulan</summary>
              <table>
                <thead>
                  <tr><th>Bulan</th><th>Tagihan</th><th>Disetor</th><th>Sisa</th></tr>
                </thead>
                <tbody>
                  {perBulan.map((b) => (
                    <tr key={b.bulan}>
                      <td>{namaBulan(b.bulan)}</td>
                      <td className="angka">{rupiah(b.tagihan)}</td>
                      <td className="angka masuk">{rupiah(b.disetor)}</td>
                      <td className={`angka ${b.sisa > 0 ? "keluar" : ""}`}>{rupiah(b.sisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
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
