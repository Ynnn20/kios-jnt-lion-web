"use client";

import { useOptimistic, useState, useTransition } from "react";
import { STATUS, type Status } from "./status";

type Barang = { id: number; nama: string; status: Status | null; info: string };
type Hasil = Promise<string | null>;

const NAMA: Record<Status, string> = { aman: "Aman", menipis: "Menipis", habis: "Habis" };
// Ikon ditebak dari nama barang; barang lain memakai ikon kotak.
const IKON: [RegExp, string][] = [
  [/karung|plastik|kantong/i, "M8 3h8l-2 4c4 2 6 6 6 9a5 5 0 01-5 5H9a5 5 0 01-5-5c0-3 2-7 6-9zM10 7h4"],
  [/resi|kertas|label|nota|struk/i, "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"],
  [/lakban|selotip|isolasi/i, "M11 3a8 8 0 108 8M11 8a3 3 0 100 6 3 3 0 000-6M11 19h10v-3"],
  [/bubble/i, "M4 4h16v16H4zM8.5 7.5a1 1 0 100 2 1 1 0 000-2M15.5 7.5a1 1 0 100 2 1 1 0 000-2M8.5 14.5a1 1 0 100 2 1 1 0 000-2M15.5 14.5a1 1 0 100 2 1 1 0 000-2"],
  [/tiss?ue?|tisu/i, "M3 11h18v9H3zM8 11c0-3 2-3 2-7 3 1 6 3 6 7"],
  [/spidol|pulpen|pensil/i, "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"],
];
const KOTAK = "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9";
const URUT = ["habis", "menipis", "aman"] as const;

const PUTUS = "Koneksi bermasalah, coba lagi.";

export function DaftarStok({ barang, ubahStatus, hapus }: { barang: Barang[]; ubahStatus: (id: number, s: Status) => Hasil; hapus?: (id: number) => Hasil }) {
  if (barang.length === 0) return <p className="kosong">Belum ada barang.</p>;
  return (
    <>
      <dl className="ringkas-stok">
        {URUT.map((s) => {
          const n = barang.filter((b) => b.status === s).length;
          return (
            <div key={s} className={n > 0 ? s : undefined}>
              <dt>{NAMA[s]}</dt>
              <dd>{n}</dd>
            </div>
          );
        })}
      </dl>
      <ul className="stok">
        {barang.map((b) => (
          <Baris key={b.id} b={b} ubahStatus={ubahStatus} hapus={hapus} />
        ))}
      </ul>
    </>
  );
}

function Baris({ b, ubahStatus, hapus }: { b: Barang; ubahStatus: (id: number, s: Status) => Hasil; hapus?: (id: number) => Hasil }) {
  // Pilihan langsung menyala saat ditekan; kalau gagal tersimpan, kembali ke semula.
  const [status, setStatus] = useOptimistic(b.status);
  const [proses, mulai] = useTransition();
  const [salah, setSalah] = useState<string | null>(null);

  const jalankan = (aksi: () => Hasil, sementara?: Status) =>
    mulai(async () => {
      if (sementara) setStatus(sementara);
      try {
        setSalah(await aksi());
      } catch {
        setSalah(PUTUS);
      }
    });

  return (
    <li className={status ?? "kosong-stok"}>
      <div className="kepala-stok">
        <span className="ikon-stok">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={IKON.find(([pola]) => pola.test(b.nama))?.[1] ?? KOTAK} />
          </svg>
        </span>
        <span className="nama-stok">
          <b>{b.nama}</b>
          <small role="status">{proses ? "Menyimpan…" : b.info}</small>
        </span>
        {hapus && (
          <button type="button" className="silang" disabled={proses} aria-label={`Hapus ${b.nama}`} title="Hapus" onClick={() => confirm(`Hapus ${b.nama} dari daftar stok?`) && jalankan(() => hapus(b.id))}>
            ×
          </button>
        )}
      </div>
      <div className="meteran" aria-hidden="true"><i /><i /><i /></div>
      <div className="pilih-stok" role="group" aria-label={`Kondisi ${b.nama}`}>
        {STATUS.map((s) => (
          <button key={s} type="button" className={s} aria-pressed={status === s} disabled={proses} onClick={() => jalankan(() => ubahStatus(b.id, s), s)}>
            {NAMA[s]}
          </button>
        ))}
      </div>
      {salah && <p className="error" role="alert">{salah}</p>}
    </li>
  );
}

export function BarangBaru({ tambah }: { tambah: (nama: string) => Hasil }) {
  const [nama, setNama] = useState("");
  const [proses, mulai] = useTransition();
  const [salah, setSalah] = useState<string | null>(null);
  return (
    <>
      <h2>Tambah barang</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (proses) return;
          mulai(async () => {
            try {
              const pesan = await tambah(nama);
              setSalah(pesan);
              if (!pesan) setNama("");
            } catch {
              setSalah(PUTUS);
            }
          });
        }}
      >
        <fieldset disabled={proses}>
          <label className="penuh">
            Nama barang
            <input value={nama} onChange={(e) => setNama(e.target.value)} required maxLength={60} placeholder="mis. Spidol" autoComplete="off" />
          </label>
          <button type="submit" className="penuh">{proses ? <><span className="putar" aria-hidden="true" />Menyimpan…</> : "Tambah"}</button>
        </fieldset>
        {salah && <p className="error penuh" role="alert">{salah}</p>}
      </form>
    </>
  );
}
