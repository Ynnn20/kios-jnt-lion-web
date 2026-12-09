import { cekBagging } from "@/lib/bagging";
import { ambilPeran } from "@/lib/peran";
import { bacaTabel } from "@/lib/rekap/umum";

// Vercel membatasi kiriman sekitar 4,5 MB.
const MAKS = 4 * 1024 * 1024;

export async function POST(request: Request) {
  if (!(await ambilPeran())) return Response.json({ error: "Belum login" }, { status: 403 });
  try {
    const files = (await request.formData()).getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length || files.length > 5) throw new Error("Pilih 1 sampai 5 file Excel");
    if (files.reduce((s, f) => s + f.size, 0) > MAKS) throw new Error("File terlalu besar (maks 4 MB)");
    const tabel = await Promise.all(
      files.map(async (f) => {
        try {
          return { nama: f.name, isi: await bacaTabel(await f.arrayBuffer()) };
        } catch {
          throw new Error(`${f.name} tidak bisa dibaca. Harus Excel .xlsx.`);
        }
      }),
    );
    return Response.json(cekBagging(tabel));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Gagal mengecek" }, { status: 400 });
  }
}
