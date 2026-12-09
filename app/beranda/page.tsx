import Link from "next/link";
import { db, hariIni, rupiah, tanggalId } from "@/lib/db";
import { langkah } from "@/lib/retur";
import { ambilRetur } from "@/lib/retur-db";

// Data selalu terbaru tiap dibuka (bukan dirender saat build).
export const dynamic = "force-dynamic";

type Tugas = { key: string; href: string; jumlah: number; warna: "habis" | "menipis" | "aman"; judul: string; ket: string };

// Beranda sprinter: kas hari ini + pekerjaan yang belum beres. (Dashboard owner ada di "/".)
export default async function Beranda() {
  const tgl = hariIni();
  const [kas, retur, stok] = await Promise.all([
    db.from("kas_harian").select("jenis, metode, nominal").eq("tanggal", tgl).is("dihapus_at", null),
    ambilRetur(),
    db.from("stok_kios").select("nama, status, diubah_at").order("id"),
  ]);
  const gagal = [kas.error?.message, retur.error, stok.error?.message].filter(Boolean);

  const total = (jenis: string, metode?: string) =>
    (kas.data ?? []).filter((r) => r.jenis === jenis && (!metode || r.metode === metode)).reduce((s, r) => s + Number(r.nominal), 0);

  const perLangkah = (l: string) => retur.paket.filter((p) => langkah(p.kios) === l).length;
  const namaStok = (s: string) => (stok.data ?? []).filter((b) => b.diubah_at && b.status === s).map((b) => b.nama as string);
  const [habis, menipis] = [namaStok("habis"), namaStok("menipis")];
  const belumDicek = (stok.data ?? []).filter((b) => !b.diubah_at).length;

  const tugas: Tugas[] = [
    { key: "hubungi", href: "/retur", jumlah: perLangkah("di_kios"), warna: "habis", judul: "Hubungi seller retur", ket: "Paket sudah di kios, sellernya belum dihubungi" },
    { key: "habis", href: "/stok", jumlah: habis.length, warna: "habis", judul: "Stok habis", ket: habis.join(", ") },
    { key: "menipis", href: "/stok", jumlah: menipis.length, warna: "menipis", judul: "Stok menipis", ket: menipis.join(", ") },
    { key: "cek", href: "/stok", jumlah: belumDicek, warna: "menipis", judul: "Cek stok", ket: "Barang yang belum pernah dicek" },
    { key: "sampai", href: "/retur", jumlah: perLangkah("belum"), warna: "menipis", judul: "Tunggu paket retur", ket: "Tandai kalau paketnya sudah sampai di kios" },
    { key: "ambil", href: "/retur", jumlah: perLangkah("dihubungi"), warna: "aman", judul: "Menunggu diambil seller", ket: "Tandai kalau sudah diambil" },
  ];
  const ada = tugas.filter((t) => t.jumlah > 0);

  return (
    <>
      <h1>Beranda</h1>
      <p className="sub">{tanggalId(tgl)}</p>
      {gagal.length > 0 && <p className="error">Sebagian data gagal diambil: {gagal.join("; ")}</p>}
      <div className="panel-dua">
        <section className="panel jnt">
          <div className="panel-kepala">
            <h2>Kas hari ini</h2>
            <strong>{rupiah(total("masuk"))}</strong>
            <small>Uang masuk dari {(kas.data ?? []).filter((r) => r.jenis === "masuk").length} transaksi</small>
          </div>
          <div className="panel-isi">
            <div className="panel-angka tiga">
              <div>
                <small>Tunai</small>
                <b>{rupiah(total("masuk", "tunai"))}</b>
              </div>
              <div>
                <small>QRIS</small>
                <b>{rupiah(total("masuk", "qris"))}</b>
              </div>
              <div>
                <small>Pengeluaran</small>
                <b className={total("keluar") > 0 ? "keluar" : undefined}>{rupiah(total("keluar"))}</b>
              </div>
            </div>
            <Link href="/kas" className="tombol">Catat transaksi</Link>
          </div>
        </section>
        <section className="panel lion">
          <div className="panel-kepala">
            <h2>Tugas</h2>
            <strong>{ada.length === 0 ? "Beres semua" : `${ada.length} tugas`}</strong>
            <small>{ada.length === 0 ? "Tidak ada retur atau stok yang perlu diurus" : "Tekan untuk mengerjakan"}</small>
          </div>
          <div className="panel-isi">
            <ul className="tugas">
              {ada.map((t) => (
                <li key={t.key}>
                  <Link href={t.href}>
                    <span className={`jumlah-tugas ${t.warna}`}>{t.jumlah}</span>
                    <span>
                      <b>{t.judul}</b>
                      <small>{t.ket}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/bagging" className="tombol">Cek bagging</Link>
          </div>
        </section>
      </div>
    </>
  );
}
