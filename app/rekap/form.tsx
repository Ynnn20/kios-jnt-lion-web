"use client";

import { useState, type FormEvent } from "react";

type Hasil = { pesan: string; nama: string; url: string; catatan: string | null };

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function Kartu({ jenis, judul, children }: { jenis: "jnt" | "lion"; judul: string; children: React.ReactNode }) {
  const [proses, setProses] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [tersalin, setTersalin] = useState(false);

  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProses(true);
    setError(null);
    setTersalin(false);
    if (hasil) URL.revokeObjectURL(hasil.url);
    setHasil(null);
    try {
      const res = await fetch("/rekap/proses", { method: "POST", body: new FormData(e.currentTarget) });
      const j = await res.json().catch(() => ({ error: "Sesi habis, silakan login lagi" }));
      if (!res.ok) throw new Error(j.error);
      const bytes = Uint8Array.from(atob(j.xlsx), (c) => c.charCodeAt(0));
      setHasil({ pesan: j.pesan, nama: j.nama, catatan: j.catatan, url: URL.createObjectURL(new Blob([bytes], { type: XLSX })) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat rekap");
    } finally {
      setProses(false);
    }
  }

  return (
    <section>
      <h2>{judul}</h2>
      <form onSubmit={kirim}>
        <input type="hidden" name="jenis" value={jenis} />
        {children}
        <button type="submit" className="penuh" disabled={proses}>
          {proses ? "Memproses…" : "Rekap"}
        </button>
      </form>
      <div aria-live="polite">
        {error && <p className="error" role="alert">{error}</p>}
        {hasil && (
          <div className="hasil-rekap">
            {hasil.catatan && <p className="peringatan">⚠ {hasil.catatan}</p>}
            <pre>{hasil.pesan}</pre>
            <div className="aksi-rekap">
              <a className="tombol" href={hasil.url} download={hasil.nama}>Unduh {hasil.nama}</a>
              <button
                type="button"
                className="sekunder"
                onClick={() => navigator.clipboard.writeText(hasil.pesan).then(() => setTersalin(true))}
              >
                {tersalin ? "✓ Tersalin" : "Salin teks WA"}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default function FormRekap() {
  return (
    <div className="dua-kolom">
      <Kartu jenis="jnt" judul="J&T">
        <label className="penuh">
          Excel mentah JMS (Ekspor waybill pengiriman)
          <input name="file" type="file" accept=".xlsx" required />
        </label>
        <label className="penuh">
          Daftar resi Tipe Pembayaran TUNAI (opsional)
          <input name="tunai" type="file" accept=".xlsx" />
          <small>Ekspor JMS yang sama dengan filter Tipe Pembayaran = TUNAI. Tanpa file ini semua PP_CASH dianggap ditagih.</small>
        </label>
      </Kartu>
      <Kartu jenis="lion" judul="Lion Parcel">
        <label className="penuh">
          Excel mentah Genesis (Laporan STT › Detail biaya)
          <input name="file" type="file" accept=".xlsx" required />
        </label>
      </Kartu>
    </div>
  );
}
