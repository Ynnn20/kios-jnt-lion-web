"use client";

import { useState, useTransition } from "react";
import { cocokCari, kelompokSeller, LANGKAH, nomorWa, pesanWa, type Langkah, type PaketRetur } from "@/lib/retur";

export type Seller = { nama: string | null; nomor: string };
type Tandai = (resi: string[], ke: string, batal: boolean) => Promise<string | null>;
type SimpanSeller = (resi: string, nama: string, nomor: string) => Promise<string | null>;

const NAMA: Record<Langkah, string> = { belum: "Belum sampai", di_kios: "Di kios", dihubungi: "Dihubungi", selesai: "Selesai" };
const KOSONG: Record<Langkah, string> = {
  belum: "Tidak ada paket retur yang ditunggu.",
  di_kios: "Tidak ada paket yang perlu dihubungi sellernya.",
  dihubungi: "Tidak ada paket yang menunggu diambil seller.",
  selesai: "Belum ada paket yang selesai.",
};

// Jalankan server action: tombol terkunci selama proses, pesan muncul kalau gagal.
function useAksi() {
  const [proses, mulai] = useTransition();
  const [salah, setSalah] = useState<string | null>(null);
  const jalankan = (aksi: () => Promise<string | null>, selesai?: () => void) =>
    mulai(async () => {
      try {
        const pesan = await aksi();
        setSalah(pesan);
        if (!pesan) selesai?.();
      } catch {
        setSalah("Koneksi bermasalah, coba lagi.");
      }
    });
  return { proses, salah, jalankan };
}

const Putar = () => <span className="putar" aria-hidden="true" />;

export default function DaftarRetur({ paket, seller, tandai, simpanSeller }: { paket: PaketRetur[]; seller: Seller[]; tandai: Tandai; simpanSeller: SimpanSeller }) {
  const isi = (l: Langkah) => paket.filter((p) => p.langkah === l);
  // Mulai dari tab yang ada pekerjaannya.
  const [tab, setTab] = useState<Langkah>(() => (["di_kios", "belum", "dihubungi"] as const).find((l) => paket.some((p) => p.langkah === l)) ?? "belum");
  const [cari, setCari] = useState("");
  const mencari = cari.trim() !== "";
  const tampil = mencari ? LANGKAH.filter((l) => isi(l).some((p) => cocokCari(p, cari))) : [tab];

  return (
    <>
      <input type="search" className="cari" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari: 4 angka terakhir resi, nama seller…" aria-label="Cari paket retur" autoComplete="off" />
      {!mencari && (
        <div className="tab" role="group" aria-label="Langkah retur">
          {LANGKAH.map((l) => (
            <button key={l} type="button" aria-pressed={l === tab} onClick={() => setTab(l)}>
              <b>{isi(l).length}</b>
              {NAMA[l]}
            </button>
          ))}
        </div>
      )}
      {mencari && tampil.length === 0 && <p className="kosong">Tidak ada paket yang cocok dengan “{cari.trim()}”.</p>}
      {tampil.map((l) => {
        const daftar = isi(l).filter((p) => !mencari || cocokCari(p, cari));
        // Di kios & dihubungi dikelompokkan per seller (satu chat untuk semua paketnya).
        const grup = l === "di_kios" || l === "dihubungi" ? kelompokSeller(daftar) : daftar.map((p) => [p]);
        return (
          <section key={l}>
            {mencari && <h2>{NAMA[l]}</h2>}
            {grup.length === 0 && <p className="kosong">{KOSONG[l]}</p>}
            <ul className="daftar">
              {grup.slice(0, l === "selesai" && !mencari ? 30 : undefined).map((g) => (
                <Grup key={g[0].resi} grup={g} langkah={l} seller={seller} tandai={tandai} simpanSeller={simpanSeller} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Grup({ grup, langkah, seller, tandai, simpanSeller }: { grup: PaketRetur[]; langkah: Langkah; seller: Seller[]; tandai: Tandai; simpanSeller: SimpanSeller }) {
  const { proses, salah, jalankan } = useAksi();
  const resi = grup.map((p) => p.resi);
  const { nama, nomor } = grup[0];
  const banyak = grup.length > 1 ? ` (${grup.length} paket)` : "";
  const maju = (ke: Langkah) => jalankan(() => tandai(resi, ke, false));
  const wa = nomor && `https://wa.me/${nomorWa(nomor)}?text=${encodeURIComponent(pesanWa(grup))}`;

  return (
    <li>
      {(nama || nomor) && (
        <p className="seller">
          <b>{nama ?? "Seller"}</b>
          {nomor && ` · ${nomor}`}
        </p>
      )}
      {grup.map((p) => (
        <Paket key={p.resi} p={p} seller={seller} tandai={tandai} simpanSeller={simpanSeller} />
      ))}

      <div className="aksi-retur">
        {langkah === "belum" && (
          <button type="button" disabled={proses} onClick={() => maju("di_kios")}>
            {proses ? <><Putar />Menyimpan…</> : "Paket sudah di kios"}
          </button>
        )}
        {langkah === "di_kios" && wa && (
          // Link asli (bukan window.open) supaya WhatsApp pasti terbuka di HP; sekalian ditandai sudah dihubungi.
          <a className="tombol wa" href={wa} target="_blank" rel="noreferrer" onClick={() => maju("dihubungi")}>
            Chat WA seller{banyak}
          </a>
        )}
        {langkah === "dihubungi" && (
          <button type="button" disabled={proses} onClick={() => confirm(`Tandai ${resi.join(", ")} sudah diambil seller?`) && maju("selesai")}>
            {proses ? <><Putar />Menyimpan…</> : `Sudah diambil seller${banyak}`}
          </button>
        )}
        {langkah === "dihubungi" && wa && <a className="tombol" href={wa} target="_blank" rel="noreferrer">Chat lagi</a>}
      </div>
      {salah && <p className="error" role="alert">{salah}</p>}
    </li>
  );
}

function Paket({ p, seller, tandai, simpanSeller }: { p: PaketRetur; seller: Seller[]; tandai: Tandai; simpanSeller: SimpanSeller }) {
  const { proses, salah, jalankan } = useAksi();
  const [ubah, setUbah] = useState(false);
  const sebelum: Record<Langkah, string | null> = { belum: null, di_kios: "di_kios", dihubungi: "dihubungi", selesai: "selesai" };
  const batal = sebelum[p.langkah];
  const isiSeller = ubah || (p.langkah === "di_kios" && !p.nomor);
  const lama = p.hari ?? 0;

  return (
    <div className="paket">
      <div className="baris">
        <span>
          <b className="resi">{p.resi}</b>
          <small>{[p.layanan === "lion" ? "Lion" : "J&T", p.tujuan, p.info].filter(Boolean).join(" · ")}</small>
          {p.sejakKios && <small>Di kios sejak {p.sejakKios}</small>}
        </span>
        {p.langkah === "selesai" ? (
          <span className="badge ok">✓ Diambil</span>
        ) : (
          lama >= 3 && <span className={`badge ${lama >= 7 ? "telat" : "tunggu"}`}>{p.langkah === "belum" ? `retur ${lama} hari lalu` : `${lama} hari belum diambil`}</span>
        )}
      </div>

      {isiSeller && <FormSeller p={p} seller={seller} simpanSeller={simpanSeller} tutup={ubah ? () => setUbah(false) : undefined} />}

      <div className="aksi-kecil">
        {!isiSeller && p.langkah !== "selesai" && (
          <button type="button" onClick={() => setUbah(true)}>{p.nomor || p.nama ? "Ubah seller" : "Isi seller"}</button>
        )}
        {p.langkah === "di_kios" && (
          <>
            <button type="button" disabled={proses} onClick={() => jalankan(() => tandai([p.resi], "dihubungi", false))}>Sudah dihubungi</button>
            <button type="button" disabled={proses} onClick={() => confirm(`Tandai ${p.resi} sudah diambil seller?`) && jalankan(() => tandai([p.resi], "selesai", false))}>Sudah diambil</button>
          </>
        )}
        {batal && (
          <button type="button" disabled={proses} onClick={() => jalankan(() => tandai([p.resi], batal, true))}>Batalkan</button>
        )}
        {proses && <Putar />}
      </div>
      {salah && <p className="error" role="alert">{salah}</p>}
    </div>
  );
}

function FormSeller({ p, seller, simpanSeller, tutup }: { p: PaketRetur; seller: Seller[]; simpanSeller: SimpanSeller; tutup?: () => void }) {
  const { proses, salah, jalankan } = useAksi();
  const [nama, setNama] = useState(p.nama ?? "");
  const [nomor, setNomor] = useState(p.nomor ?? "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!proses) jalankan(() => simpanSeller(p.resi, nama, nomor), tutup);
      }}
    >
      <fieldset disabled={proses}>
        {seller.length > 0 && (
          <label className="penuh">
            Seller yang pernah diisi
            <select
              value=""
              onChange={(e) => {
                const s = seller[Number(e.target.value)];
                setNama(s.nama ?? "");
                setNomor(s.nomor);
              }}
            >
              <option value="" disabled>Pilih…</option>
              {seller.map((s, i) => (
                <option key={s.nomor} value={i}>{s.nama ? `${s.nama} · ${s.nomor}` : s.nomor}</option>
              ))}
            </select>
          </label>
        )}
        <label className="penuh">
          Nama seller
          <input value={nama} onChange={(e) => setNama(e.target.value)} maxLength={100} autoComplete="off" />
        </label>
        <label className="penuh">
          Nomor WA seller
          <input value={nomor} onChange={(e) => setNomor(e.target.value)} type="tel" inputMode="tel" required={!tutup} placeholder="08xxxxxxxxxx" pattern="\+?[0-9\s\-\(\)\.]{8,20}" title="Nomor HP, contoh 081234567890" autoComplete="off" />
        </label>
        <button type="submit" className={tutup ? undefined : "penuh"}>{proses ? <><Putar />Menyimpan…</> : "Simpan seller"}</button>
        {tutup && <button type="button" className="sekunder" onClick={tutup}>Batal</button>}
      </fieldset>
      {salah && <p className="error penuh" role="alert">{salah}</p>}
    </form>
  );
}
