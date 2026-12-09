import Link from "next/link";
import Grafik from "./grafik";
import { belumDisetor, besok, db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { MULAI_PPCASH, ppCashPerMinggu } from "@/lib/ppcash";
import { bacaJnt, bacaLion, dataGrafik } from "@/lib/pesan";
import { MULAI_VIP, vipPerBulan } from "@/lib/vip";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

type Rekap = { tanggal: string; pesan: string; terkirim_at: string | null };

export default async function Dashboard() {
  const tgl = hariIni();
  // Sampai hari ini (tanggal < besok), sama dengan belumDisetor().
  const sampai = besok(tgl);
  const [setor, jnt, lion, vipRekap, vipSetor, ppRekap, ppSetor, ppLunas, stok] = await Promise.all([
    belumDisetor().catch((e: Error) => e),
    db.from("rekap_jnt").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
    db.from("rekap_lion").select("tanggal, pesan, terkirim_at").order("tanggal", { ascending: false }).limit(7),
    db.from("rekap_jnt").select("tanggal, tagihan_vip").gte("tanggal", MULAI_VIP).lt("tanggal", sampai),
    db.from("jnt_setoran").select("jumlah").eq("jenis", "vip").lt("tanggal_setor", sampai),
    db.from("rekap_jnt").select("tanggal, tagihan").gte("tanggal", MULAI_PPCASH).lt("tanggal", sampai),
    db.from("jnt_setoran").select("tanggal_setor, jumlah").eq("jenis", "pp_cash").lt("tanggal_setor", sampai),
    db.from("jnt_setor").select("sampai_tanggal").lt("sampai_tanggal", sampai).order("sampai_tanggal", { ascending: false }).limit(1),
    db.from("stok_kios").select("nama, status").in("status", ["menipis", "habis"]).order("status").order("id"),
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

  const rekapJnt = (jnt.data as Rekap[]).map((r) => ({ ...r, ...bacaJnt(r.pesan) }));
  const rekapLion = (lion.data as Rekap[]).map((r) => ({ ...r, ...bacaLion(r.pesan) }));
  const [jntBaru, lionBaru] = [rekapJnt[0], rekapLion[0]];
  const peta = (rows: RekapAngka[]) => new Map(rows.map((r) => [r.tanggal, r.pemasukan]));
  const grafikSampai = [jntBaru?.tanggal, lionBaru?.tanggal].filter((t) => t !== undefined).sort().at(-1) ?? tgl;
  const uang = (n: number | null | undefined) => (n == null ? "–" : rupiah(n));

  return (
    <>
      <h1>Dashboard</h1>
      <p className="sub">{tanggalId(tgl)}</p>
      {stok.data && stok.data.length > 0 && (
        <Link href="/stok" className="info-stok">
          {(["habis", "menipis"] as const).map((s) => {
            const nama = stok.data.filter((b) => b.status === s).map((b) => b.nama);
            return nama.length > 0 && <span key={s}><b className={s}>Stok {s}:</b> {nama.join(", ")}</span>;
          })}
        </Link>
      )}
      <Grafik data={dataGrafik(grafikSampai, peta(rekapJnt), peta(rekapLion))} />
      <div className="panel-dua">
        <section className="panel jnt">
          <div className="panel-kepala">
            <h2>J&T Express</h2>
            <strong>{uang(jntBaru?.pemasukan)}</strong>
            <small>{jntBaru ? `Pemasukan ${tanggalId(jntBaru.tanggal)}${jntBaru.resi === null ? "" : ` · ${jntBaru.resi} resi`}` : "Belum ada rekap"}</small>
          </div>
          <div className="panel-isi">
            <div className="panel-angka">
              <div>
                <small>PP_CASH belum disetor</small>
                <b>{rupiah(setor.ppCash)}</b>
                <small>{setor.sejak ? `sejak ${tanggalPendek(setor.sejak)}` : "tidak ada tunggakan"}</small>
                <small>setor terakhir {setor.setorTerakhir ? tanggalPendek(setor.setorTerakhir) : "-"}</small>
              </div>
              <div>
                <small>VIP belum disetor</small>
                <b>{rupiah(setor.vip)}</b>
                <small>setor terakhir {setor.setorVipTerakhir ? tanggalPendek(setor.setorVipTerakhir) : "-"}</small>
              </div>
            </div>
            <div className="rincian-grup">
              {perMinggu.length > 0 && (
                <details className="rincian">
                  <summary>PP_CASH per minggu</summary>
                  <div className="rincian-isi">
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
                  </div>
                </details>
              )}
              {perBulan.length > 0 && (
                <details className="rincian">
                  <summary>VIP per bulan</summary>
                  <div className="rincian-isi">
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
                  </div>
                </details>
              )}
            </div>
            <Link href="/setor" className="tombol">Catat setoran</Link>
            <RekapList judul="Rekap J&T" rows={rekapJnt} />
          </div>
        </section>
        <section className="panel lion">
          <div className="panel-kepala">
            <h2>Lion Parcel</h2>
            <strong>{uang(lionBaru?.pemasukan)}</strong>
            <small>{lionBaru ? `Komisi ${tanggalId(lionBaru.tanggal)}${lionBaru.resi === null ? "" : ` · ${lionBaru.resi} resi`}` : "Belum ada rekap"}</small>
          </div>
          <div className="panel-isi">
            <div className="panel-angka">
              <div>
                <small>Modal terpakai minggu ini</small>
                <b>{uang(lionBaru?.modal)}</b>
                <small>{lionBaru ? `per ${tanggalPendek(lionBaru.tanggal)}` : ""}</small>
              </div>
              <div>
                <small>Topup berikutnya</small>
                <b>{lionBaru?.topup === "hari itu juga" ? tanggalPendek(lionBaru.tanggal) : (lionBaru?.topup ?? "–")}</b>
              </div>
            </div>
            <Link href="/rekap" className="tombol">Buat rekap manual</Link>
            <RekapList judul="Rekap Lion Parcel" rows={rekapLion} />
          </div>
        </section>
      </div>
    </>
  );
}

type RekapAngka = Rekap & { pemasukan: number | null };

// "2026-12-09" → "Rab, 9 Des"
const tanggalPendek = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso));

function RekapList({ judul, rows }: { judul: string; rows: RekapAngka[] }) {
  return (
    <>
      <h3>{judul}</h3>
      {rows.length === 0 && <p className="kosong">Belum ada rekap.</p>}
      {rows.map((r) => (
        <details key={r.tanggal}>
          <summary>
            <span className="tgl">{tanggalPendek(r.tanggal)}</span>
            <span className="nilai">{r.pemasukan === null ? "–" : rupiah(r.pemasukan)}</span>
            <span className={`badge ${r.terkirim_at ? "ok" : "tunggu"}`}>{r.terkirim_at ? "✓ Terkirim" : "Belum"}</span>
          </summary>
          <pre>{r.pesan}</pre>
        </details>
      ))}
    </>
  );
}
