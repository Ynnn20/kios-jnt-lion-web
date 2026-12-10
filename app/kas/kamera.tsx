"use client";

import { useEffect, useRef, useState } from "react";
import { bacaResi, bacaTulisan } from "./pindai";
import type { Layanan } from "@/lib/pindai";

export type HasilPindai = { resi: string; layanan: Layanan; harga: number[]; bulanan: boolean };

const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Scan langsung dari kamera: cari barcode di tiap gambar, lalu baca harganya sampai dua kali terbaca sama.
// onHasil dipanggil sekali; `selesaiDulu` = true kalau resi itu tidak perlu dibaca harganya (sudah pernah di-scan).
export default function Kamera({ onHasil, onTutup, selesaiDulu }: { onHasil: (h: HasilPindai) => void; onTutup: () => void; selesaiDulu: (resi: string) => boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const jalur = useRef<MediaStreamTrack | null>(null);
  const [resi, setResi] = useState<{ resi: string; layanan: Layanan } | null>(null);
  const [salah, setSalah] = useState<string | null>(null);
  const [senter, setSenter] = useState<boolean | null>(null); // null = HP tidak punya senter
  // Selalu panggil fungsi terbaru dari form tanpa menyalakan ulang kamera.
  const panggil = useRef({ onHasil, selesaiDulu });
  useEffect(() => {
    panggil.current = { onHasil, selesaiDulu };
  });

  useEffect(() => {
    let aktif = true;
    let aliran: MediaStream | null = null;
    dialog.current?.showModal();

    async function pindaiTerus(v: HTMLVideoElement) {
      let dapat = null as { resi: string; layanan: Layanan } | null;
      let suara = new Map<number, number>();
      let bulanan = false;
      let mulaiHarga = 0;
      while (aktif) {
        const gambar = v.videoWidth ? await bacaResi(v).catch(() => null) : null;
        if (!aktif) return;
        if (!gambar) {
          await jeda(120);
          continue;
        }
        if (dapat?.resi !== gambar.resi) {
          dapat = { resi: gambar.resi, layanan: gambar.layanan };
          suara = new Map();
          bulanan = false;
          mulaiHarga = Date.now();
          navigator.vibrate?.(80);
          setResi(dapat);
          if (panggil.current.selesaiDulu(dapat.resi)) return panggil.current.onHasil({ ...dapat, harga: [], bulanan });
        }
        // Gagal memuat pembaca harga (koneksi putus): nomor resinya tetap dipakai.
        const baca: { harga: number[]; bulanan: boolean } | null = await bacaTulisan(gambar.kanvas, gambar.layanan).catch(() => null);
        if (!aktif) return;
        if (!baca) return panggil.current.onHasil({ ...dapat, harga: [], bulanan });
        bulanan ||= baca.bulanan;
        for (const h of baca.harga) suara.set(h, (suara.get(h) ?? 0) + 1);
        const pasti = baca.harga.length === 1 && suara.size === 1 && suara.get(baca.harga[0])! >= 2;
        const lama = Date.now() - mulaiHarga;
        if (pasti || (suara.size > 0 && lama > 10_000)) {
          navigator.vibrate?.([60, 60, 60]);
          const harga: number[] = [...suara].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n);
          return panggil.current.onHasil({ ...dapat, harga, bulanan });
        }
        if (lama > 20_000) return panggil.current.onHasil({ ...dapat, harga: [], bulanan });
      }
    }

    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("tidak ada kamera");
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        const v = video.current;
        if (!aktif || !v) return s.getTracks().forEach((t) => t.stop());
        aliran = s;
        jalur.current = s.getVideoTracks()[0];
        if ((jalur.current?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setSenter(false);
        v.srcObject = s;
        await v.play();
        await pindaiTerus(v);
      } catch (e) {
        if (!aktif) return;
        const ditolak = e instanceof DOMException && e.name === "NotAllowedError";
        setSalah(ditolak ? "Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau pakai foto." : "Kamera tidak bisa dibuka. Pakai foto saja.");
      }
    })();

    return () => {
      aktif = false;
      aliran?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const gantiSenter = () => {
    const nyala = !senter;
    jalur.current
      ?.applyConstraints({ advanced: [{ torch: nyala } as MediaTrackConstraintSet] })
      .then(() => setSenter(nyala))
      .catch(() => setSenter(null));
  };

  return (
    <dialog ref={dialog} className="kamera" aria-label="Scan resi" onClose={onTutup}>
      <div className="layar-kamera">
        <video ref={video} playsInline muted />
        {!salah && <span className={`bidik ${resi ? "dapat" : ""}`} aria-hidden="true" />}
      </div>
      <div className="bawah-kamera">
        <p role="status" className={salah ? "error" : undefined}>
          {salah ?? (resi ? <><b>✓ {resi.resi}</b>Membaca harga, tahan sebentar…</> : "Arahkan kamera sampai seluruh resi masuk kotak")}
        </p>
        <div className="tombol-kamera">
          {resi && <button type="button" onClick={() => onHasil({ ...resi, harga: [], bulanan: false })}>Ketik harganya</button>}
          {senter !== null && <button type="button" className="sekunder" aria-pressed={senter} onClick={gantiSenter}>{senter ? "Matikan senter" : "Senter"}</button>}
          <button type="button" className="sekunder" onClick={onTutup}>Tutup</button>
        </div>
      </div>
    </dialog>
  );
}
