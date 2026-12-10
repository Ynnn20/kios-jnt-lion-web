import type { PSM, Worker } from "tesseract.js";
import { bacaHarga, layananResi, pilihResi, resiBulanan, sudutFoto, type Layanan } from "@/lib/pindai";

// Baca foto resi langsung di HP (foto tidak dikirim ke server). File pembaca disalin oleh scripts/salin-pindai.mjs.
const ASAL = "/pindai/v1";

let pekerja: Promise<Worker> | null = null;

// Dipanggil begitu tombol scan ditekan, supaya pembaca tulisan mulai diunduh selagi memotret.
export function siapkanPindai() {
  pekerja ??= (async () => {
    const { createWorker } = await import("tesseract.js");
    return createWorker("eng", 1, { workerPath: `${ASAL}/worker.min.js`, corePath: ASAL, langPath: ASAL });
  })();
  // Gagal unduh (koneksi putus) → coba lagi di scan berikutnya.
  pekerja.catch(() => (pekerja = null));
  return pekerja;
}

// Sisi panjang dijadikan 1600–2200 px: cukup tajam untuk dibaca, tidak terlalu berat di HP.
async function keKanvas(sumber: Blob | HTMLVideoElement) {
  const gambar = await createImageBitmap(sumber);
  const panjang = Math.max(gambar.width, gambar.height);
  const skala = Math.min(Math.max(panjang, 1600), 2200) / panjang;
  const kanvas = document.createElement("canvas");
  kanvas.width = Math.round(gambar.width * skala);
  kanvas.height = Math.round(gambar.height * skala);
  const c = kanvas.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
  gambar.close();
  return { kanvas, data: c.getImageData(0, 0, kanvas.width, kanvas.height) };
}

// Luruskan foto yang miring / menyamping supaya tulisannya terbaca.
function putar(asal: HTMLCanvasElement, derajat: number) {
  if (Math.abs(derajat) < 0.7) return asal;
  const r = (-derajat * Math.PI) / 180;
  const [sin, cos] = [Math.abs(Math.sin(r)), Math.abs(Math.cos(r))];
  const k = document.createElement("canvas");
  k.width = Math.round(asal.width * cos + asal.height * sin);
  k.height = Math.round(asal.width * sin + asal.height * cos);
  const c = k.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, k.width, k.height);
  c.translate(k.width / 2, k.height / 2);
  c.rotate(r);
  c.drawImage(asal, -asal.width / 2, -asal.height / 2);
  return k;
}

// Nomor resi dari barcode di foto atau gambar kamera. Melempar Error dengan pesan untuk pengguna kalau tidak ketemu.
export async function bacaResi(sumber: Blob | HTMLVideoElement) {
  const [{ kanvas, data }, zxing] = await Promise.all([keKanvas(sumber), import("zxing-wasm/reader")]);
  zxing.prepareZXingModule({ overrides: { locateFile: (p: string, awal: string) => (p.endsWith(".wasm") ? `${ASAL}/${p}` : awal + p) } });
  const hasil = await zxing.readBarcodes(data, { formats: ["Code128"], tryHarder: true, maxNumberOfSymbols: 10 });
  const resi = pilihResi(hasil.map((h) => h.text));
  if (resi.length === 0) throw new Error("Barcode resi tidak terbaca. Foto lebih dekat, terang, dan tidak buram.");
  if (resi.length > 1) throw new Error(`Ada ${resi.length} resi di foto. Foto satu resi saja.`);
  const sudut = sudutFoto(
    hasil
      .filter((h) => h.text.trim().toUpperCase() === resi[0])
      .map(({ position: p }) => (Math.atan2(p.topRight.y - p.topLeft.y, p.topRight.x - p.topLeft.x) * 180) / Math.PI),
  );
  return { resi: resi[0], layanan: layananResi(resi[0])!, kanvas: putar(kanvas, sudut) };
}

// Kemungkinan harga dari tulisan di resi (lihat bacaHarga). Dibaca dua cara karena hasilnya saling melengkapi.
export async function bacaTulisan(kanvas: HTMLCanvasElement, layanan: Layanan) {
  const w = await siapkanPindai();
  let teks = "";
  let harga: number[] = [];
  // 11 = teks tersebar, 6 = satu blok teks
  for (const mode of ["11", "6"]) {
    await w.setParameters({ tessedit_pageseg_mode: mode as PSM });
    teks += "\n" + (await w.recognize(kanvas)).data.text;
    harga = bacaHarga(teks, layanan);
    if (harga.length) break;
  }
  return { harga, bulanan: resiBulanan(teks) };
}
