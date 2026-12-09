"use client";

import { useState, type FormEvent } from "react";

type Hasil = { total: number; belum: string[]; jam: string };

export default function FormBagging() {
  const [proses, setProses] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [tersalin, setTersalin] = useState(false);

  async function cek(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (proses) return;
    const isi = new FormData(e.currentTarget);
    setProses(true);
    setError(null);
    setHasil(null);
    setTersalin(false);
    try {
      const res = await fetch("/bagging/proses", { method: "POST", body: isi });
      const j = await res.json().catch(() => ({ error: "Sesi habis, silakan login lagi" }));
      if (!res.ok || !Array.isArray(j.belum)) throw new Error(j.error ?? "Gagal mengecek");
      const jam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date());
      setHasil({ total: j.total, belum: j.belum, jam });
    } catch (err) {
      setError(err instanceof TypeError ? "Koneksi bermasalah, coba lagi." : (err as Error).message);
    } finally {
      setProses(false);
    }
  }

  const beres = hasil?.belum.length === 0;
  return (
    <>
      <form onSubmit={cek}>
        <label className="penuh">
          File Excel dari JMS
          <input name="file" type="file" accept=".xlsx" multiple required disabled={proses} onChange={() => { setHasil(null); setError(null); }} />
          <small>Harus memuat riwayat scan. Boleh pilih beberapa file sekaligus.</small>
        </label>
        <button type="submit" className="penuh" disabled={proses}>
          {proses ? <><span className="putar" aria-hidden="true" />Mengecek…</> : "Cek sekarang"}
        </button>
      </form>
      <div className="hasil-bagging" aria-live="polite">
        {error && <p className="error" role="alert">{error}</p>}
        {hasil && (
          <>
            <div className={`status-bagging ${beres ? "ok" : "kurang"}`}>
              <strong>{beres ? `✓ Semua ${hasil.total} paket sudah Scan Pack` : `${hasil.belum.length} paket BELUM Scan Pack`}</strong>
              <span>{beres ? `Dicek jam ${hasil.jam}` : `Dari ${hasil.total} paket, dicek jam ${hasil.jam}. Cari dan scan ulang paket ini, lalu cek lagi.`}</span>
            </div>
            {!beres && (
              <>
                <ol className="daftar-resi">
                  {hasil.belum.map((r) => <li key={r} className="resi">{r}</li>)}
                </ol>
                <button type="button" className="sekunder" onClick={() => navigator.clipboard.writeText(hasil.belum.join("\n")).then(() => setTersalin(true), () => {})}>
                  {tersalin ? "✓ Tersalin" : "Salin daftar resi"}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
