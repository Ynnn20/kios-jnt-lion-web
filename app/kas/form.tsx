"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { rupiah } from "@/lib/rupiah";

export type HasilSimpan = { status: "ok" | "sudah" } | { status: "gagal"; pesan: string };

// crypto.randomUUID hanya ada di https/localhost; getRandomValues ada di mana saja.
function kunciBaru() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export default function FormKas({ simpan }: { simpan: (form: FormData) => Promise<HasilSimpan> }) {
  const [menyimpan, mulai] = useTransition();
  const [lambat, setLambat] = useState(false);
  const [info, setInfo] = useState<{ jenis: "ok" | "peringatan" | "error"; teks: string } | null>(null);
  // Ref (bukan state) supaya ketukan kedua yang sangat cepat, sebelum layar diperbarui, juga tertahan.
  const jalan = useRef(false);
  // Kunci transaksi tetap sama selama belum pasti tersimpan: kirim ulang ditolak database kalau sudah masuk.
  const kunci = useRef<string | null>(null);

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (jalan.current) return;
    jalan.current = true;
    const el = e.currentTarget;
    const isi = new FormData(el);
    kunci.current ??= kunciBaru();
    isi.set("kunci", kunci.current);
    setInfo(null);
    setLambat(false);
    const timer = setTimeout(() => setLambat(true), 5000);

    mulai(async () => {
      try {
        const hasil = await simpan(isi);
        if (hasil.status === "gagal") {
          setInfo({ jenis: "error", teks: hasil.pesan });
          return;
        }
        kunci.current = null;
        el.reset();
        (el.elements.namedItem("oleh") as HTMLInputElement).value = String(isi.get("oleh") ?? "");
        setInfo(
          hasil.status === "ok"
            ? { jenis: "ok", teks: `✓ Tersimpan: ${isi.get("jenis") === "keluar" ? "pengeluaran" : "uang masuk"} ${rupiah(Number(isi.get("nominal")))}` }
            : { jenis: "peringatan", teks: "Transaksi ini ternyata sudah tersimpan tadi, jadi tidak dicatat dua kali. Cek di daftar transaksi." },
        );
      } catch {
        setInfo({ jenis: "error", teks: "Koneksi bermasalah. Isian masih ada, tekan Simpan lagi. Tidak akan tercatat dua kali." });
      } finally {
        clearTimeout(timer);
        jalan.current = false;
      }
    });
  }

  return (
    <form onSubmit={kirim} aria-busy={menyimpan}>
      <fieldset disabled={menyimpan}>
        <label>
          Jenis
          <select name="jenis">
            <option value="masuk">Uang masuk</option>
            <option value="keluar">Pengeluaran</option>
          </select>
        </label>
        <label>
          Metode
          <select name="metode">
            <option value="tunai">Tunai</option>
            <option value="qris">QRIS</option>
          </select>
        </label>
        <label className="penuh">
          Layanan
          <select name="layanan">
            <option value="jnt">J&T</option>
            <option value="lion">Lion Parcel</option>
            <option value="umum">Umum (karung, lakban, dll)</option>
          </select>
        </label>
        <label className="penuh">
          Nominal (Rp)
          <input name="nominal" type="number" inputMode="numeric" min="1" required placeholder="0" />
        </label>
        <label className="penuh">
          No. resi
          <input
            name="no_resi"
            placeholder="opsional · lebih dari satu: pisah koma"
            autoCapitalize="characters"
            autoComplete="off"
            pattern="[A-Za-z0-9,;\s]*"
            title="Huruf dan angka saja, pisahkan beberapa resi dengan koma"
          />
        </label>
        <label className="penuh">
          Catatan
          <input name="catatan" placeholder="opsional" />
        </label>
        <label className="penuh">
          Dicatat oleh
          <input name="oleh" placeholder="Gandi / Reno" />
        </label>
        <button type="submit" className="penuh">
          {menyimpan ? <><span className="putar" aria-hidden="true" />Menyimpan…</> : "Simpan"}
        </button>
      </fieldset>
      <div className="penuh" role="status">
        {menyimpan
          ? lambat && <p className="peringatan">Koneksi lagi lambat. Tunggu sebentar, jangan tutup halaman ini.</p>
          : info && <p className={info.jenis === "ok" ? "berhasil" : info.jenis}>{info.teks}</p>}
      </div>
    </form>
  );
}
