"use client";

import { useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { rupiah } from "@/lib/rupiah";
import { bacaResi, bacaTulisan, siapkanPindai } from "./pindai";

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
  const [pindai, setPindai] = useState<"resi" | "harga" | null>(null);
  const [infoPindai, setInfoPindai] = useState<{ jenis: "berhasil" | "peringatan" | "error"; teks: string } | null>(null);
  // Harga yang masih meragukan: sprinter memilih yang sesuai resi.
  const [pilihan, setPilihan] = useState<number[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const [lambat, setLambat] = useState(false);
  const [info, setInfo] = useState<{ jenis: "ok" | "peringatan" | "error"; teks: string } | null>(null);
  // Ref (bukan state) supaya ketukan kedua yang sangat cepat, sebelum layar diperbarui, juga tertahan.
  const jalan = useRef(false);
  // Kunci transaksi tetap sama selama belum pasti tersimpan: kirim ulang ditolak database kalau sudah masuk.
  const kunci = useRef<string | null>(null);

  function tambahNominal(n: number) {
    const nominal = formRef.current?.elements.namedItem("nominal") as HTMLInputElement | undefined;
    if (nominal) nominal.value = String(Number(nominal.value) + n);
  }

  // Foto resi → isi nomor resi, layanan, dan nominal. Beberapa resi: foto satu per satu, nominalnya dijumlah.
  async function pindaiFoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya foto yang sama bisa dipilih lagi
    const el = formRef.current;
    if (!file || !el) return;
    const isian = (n: string) => el.elements.namedItem(n) as HTMLInputElement;
    setInfoPindai(null);
    setPilihan([]);
    setPindai("resi");
    let nomor = "";
    try {
      const { resi, layanan, kanvas } = await bacaResi(file);
      nomor = resi;
      const daftar = isian("no_resi").value.toUpperCase().split(/[\s,;]+/).filter(Boolean);
      if (daftar.includes(resi)) {
        setInfoPindai({ jenis: "peringatan", teks: `Resi ${resi} sudah di-scan.` });
        return;
      }
      const bedaLayanan = daftar.length > 0 && isian("layanan").value !== layanan;
      isian("no_resi").value = [...daftar, resi].join(", ");
      if (daftar.length === 0) isian("layanan").value = layanan;
      setPindai("harga");
      const { harga, bulanan } = await bacaTulisan(kanvas, layanan);
      const campur = bedaLayanan ? " Resi J&T dan Lion sebaiknya dicatat terpisah." : "";
      if (harga.length > 1) {
        setPilihan(harga);
        setInfoPindai({ jenis: "peringatan", teks: `Resi ${resi} terbaca. Pilih harga yang tertulis di resi:${campur}` });
        return;
      }
      if (harga.length === 0) {
        setInfoPindai({ jenis: "peringatan", teks: `Resi ${resi} terbaca, tapi harganya tidak. ${daftar.length ? "Tambahkan harganya ke nominal" : "Ketik harganya"}.${campur}` });
        return;
      }
      tambahNominal(harga[0]);
      const teks = `${resi}: ${rupiah(harga[0])}. Cocokkan dulu dengan resinya.`;
      if (bulanan || campur) setInfoPindai({ jenis: "peringatan", teks: `${teks}${bulanan ? " Resi ini BULANAN, biasanya tidak dibayar di loket." : ""}${campur}` });
      else setInfoPindai({ jenis: "berhasil", teks: `✓ ${teks}` });
    } catch (err) {
      const pesan = err instanceof Error && !nomor ? err.message : "Pembaca harga gagal dimuat. Nomor resi sudah terisi, ketik harganya.";
      setInfoPindai({ jenis: nomor ? "peringatan" : "error", teks: pesan });
    } finally {
      setPindai(null);
    }
  }

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (jalan.current || pindai) return;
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
        setInfoPindai(null);
        setPilihan([]);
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
    <form ref={formRef} onSubmit={kirim} aria-busy={menyimpan || pindai !== null}>
      <fieldset disabled={menyimpan || pindai !== null}>
        <label className="pindai penuh">
          {pindai ? (
            <><span className="putar" aria-hidden="true" />{pindai === "resi" ? "Membaca barcode…" : "Membaca harga…"}</>
          ) : (
            <>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7" />
              </svg>
              Scan resi
            </>
          )}
          <input type="file" accept="image/*" capture="environment" className="sr" onClick={() => void siapkanPindai().catch(() => {})} onChange={pindaiFoto} />
        </label>
        <div className="penuh" role="status">
          {infoPindai && <p className={infoPindai.jenis}>{infoPindai.teks}</p>}
        </div>
        {pilihan.length > 0 && (
          <div className="pilih-harga penuh">
            {pilihan.map((n) => (
              <button
                key={n}
                type="button"
                className="sekunder"
                onClick={() => {
                  tambahNominal(n);
                  setPilihan([]);
                  setInfoPindai({ jenis: "berhasil", teks: `✓ Harga ${rupiah(n)} dipakai.` });
                }}
              >
                {rupiah(n)}
              </button>
            ))}
          </div>
        )}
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
            // Alat scan barcode mengirim Enter: jangan langsung tersimpan, siapkan untuk resi berikutnya.
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const v = e.currentTarget.value.trim().replace(/,$/, "");
              if (v) e.currentTarget.value = `${v}, `;
            }}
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
