// Menyalin file pembaca resi (barcode & tulisan) dari node_modules ke public/pindai/v1 supaya dimuat dari web sendiri, bukan CDN.
// Jalan otomatis sebelum `npm run dev` / `npm run build`. Kalau versi library diganti, naikkan v1 → v2 (juga di app/kas/pindai.ts).
import { cpSync, mkdirSync } from "node:fs";

const tujuan = "public/pindai/v1";
mkdirSync(tujuan, { recursive: true });
for (const f of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "zxing-wasm/dist/reader/zxing_reader.wasm",
])
  cpSync(`node_modules/${f}`, `${tujuan}/${f.split("/").at(-1)}`);
