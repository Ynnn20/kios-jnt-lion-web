import { rupiah } from "@/lib/db";
import type { HariGrafik } from "@/lib/pesan";

const hari = (iso: string, opsi: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { ...opsi, timeZone: "UTC" }).format(new Date(iso));
const ringkas = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")}jt` : `${Math.round(n / 1000)}rb`);

// Grafik batang bertumpuk pemasukan J&T + Lion per hari (tanpa library).
export default function Grafik({ data }: { data: HariGrafik[] }) {
  const maks = Math.max(1, ...data.map((d) => (d.jnt ?? 0) + (d.lion ?? 0)));
  // Hari yang salah satu rekapnya ada tapi yang lain tidak terbaca: batangnya belum lengkap.
  const kurang = data.filter((d) => (d.jnt === null) !== (d.lion === null));
  const teks = (n: number | null) => (n === null ? "tidak ada data" : rupiah(n));
  return (
    <section className="grafik">
      <div className="grafik-kepala">
        <h2>Pemasukan 7 hari</h2>
        <span className="legenda"><i className="jnt" />J&T <i className="lion" />Lion</span>
      </div>
      <ul>
        {data.map((d) => {
          const total = (d.jnt ?? 0) + (d.lion ?? 0);
          const nama = hari(d.tanggal, { weekday: "long", day: "numeric", month: "long" });
          const isi = `${nama}: J&T ${teks(d.jnt)}, Lion ${teks(d.lion)}`;
          return (
            <li key={d.tanggal} title={isi}>
              <span className="sr">{isi}</span>
              <div className="batang" aria-hidden="true">
                <small>{total > 0 ? ringkas(total) + (kurang.includes(d) ? "*" : "") : "–"}</small>
                {(d.lion ?? 0) > 0 && <i className="lion" style={{ height: `${((d.lion ?? 0) / maks) * 100}px` }} />}
                {(d.jnt ?? 0) > 0 && <i className="jnt" style={{ height: `${((d.jnt ?? 0) / maks) * 100}px` }} />}
              </div>
              <span className="hari" aria-hidden="true">{hari(d.tanggal, { weekday: "short" })}<br />{hari(d.tanggal, { day: "numeric" })}</span>
            </li>
          );
        })}
      </ul>
      {kurang.length > 0 && <p>* Baru sebagian: pemasukan salah satu layanan tidak ada di rekap hari itu.</p>}
    </section>
  );
}
