import { db } from "@/lib/db";
import { ambilPeran } from "@/lib/peran";
import { excelJnt, pesanJnt, siapkanJnt, tanggalJnt } from "@/lib/rekap/jnt";
import { excelLion, modalLion, pesanLion, siapkanLion, tanggalLion } from "@/lib/rekap/lion";
import { bacaTabel, geserHari, keBase64, teks, wajibKolom } from "@/lib/rekap/umum";
import { ambilTarif } from "@/lib/tarif";

// Rekap manual: Excel mentah → teks WA + Excel rekap. Hanya membaca Supabase (tunggakan, rekap Lion sebelumnya),
// tidak menulis ke tabel rekap supaya tidak bentrok dengan rekap otomatis malam.
const MAKS = 10 * 1024 * 1024;

const ambilFile = (form: FormData, nama: string) => {
  const f = form.get(nama);
  if (!(f instanceof File) || f.size === 0) return null;
  if (f.size > MAKS) throw new Error("File terlalu besar (maks 10 MB)");
  return f;
};

async function rekapJnt(form: FormData, file: File) {
  const fTunai = ambilFile(form, "tunai");
  let tunai: Set<string> | undefined;
  if (fTunai) {
    const t = await bacaTabel(await fTunai.arrayBuffer());
    wajibKolom(t, ["No. Waybill"], "daftar resi TUNAI dari JMS");
    tunai = new Set(t.baris.map((b) => teks(b["No. Waybill"])).filter(Boolean));
  }
  const d = siapkanJnt(await bacaTabel(await file.arrayBuffer()), await ambilTarif(), tunai);
  const tgl = tanggalJnt(d);
  if (!tgl) throw new Error("Tidak ada resi untuk direkap (semua VOID atau file kosong)");

  const [tg, vp] = await Promise.all([db.rpc("jnt_tunggakan", { p_tanggal: tgl }).single(), db.rpc("jnt_vip_bulan", { p_tanggal: tgl }).single()]);
  if (tg.error || vp.error) throw new Error("Gagal ambil tunggakan: " + (tg.error || vp.error)!.message);
  const a = tg.data as { tunggakan: number; hari: number; sejak: string | null; setor_terakhir: string | null };
  const b = vp.data as { vip_bulan: number; vip_lalu: number };
  const t = { tunggakan: Number(a.tunggakan), hari: Number(a.hari), sejak: a.sejak, setorTerakhir: a.setor_terakhir, vipBulan: Number(b.vip_bulan), vipLalu: Number(b.vip_lalu) };

  const { wb } = await excelJnt(d, tgl, t, file.name);
  return {
    pesan: pesanJnt(d, tgl, t),
    nama: `REKAP_JNT_${tgl}.xlsx`,
    xlsx: await keBase64(wb),
    catatan: tunai ? null : "Tanpa daftar resi TUNAI: semua PP_CASH loket dihitung sebagai tagihan ke J&T (bisa lebih besar dari tagihan sebenarnya).",
  };
}

async function rekapLion(file: File) {
  const s = siapkanLion(await bacaTabel(await file.arrayBuffer()));
  const tgl = tanggalLion(s);
  if (!tgl) throw new Error("Tidak ada STT untuk direkap");
  // Modal terpakai hari-hari sebelumnya di minggu yang sama, dibaca dari teks rekap Lion tersimpan.
  // shortcut: angkanya sudah dibulatkan ke rupiah di teks WA, jadi akumulasi bisa beda Rp1 dari modal_lion.csv; simpan angka mentah di tabel kalau perlu presisi.
  const { data, error } = await db.from("rekap_lion").select("tanggal, pesan").gte("tanggal", geserHari(tgl, -6)).lt("tanggal", tgl);
  if (error) throw new Error("Gagal ambil rekap Lion sebelumnya: " + error.message);
  const sebelumnya = data.flatMap((r) => {
    const m = /Pindahkan ke Modal Lion: Rp([\d.]+)/.exec(r.pesan ?? "");
    return m ? [{ tanggal: r.tanggal as string, modal: Number(m[1].replaceAll(".", "")) }] : [];
  });
  const m = modalLion(s, tgl, sebelumnya);
  return { pesan: pesanLion(s, m), nama: `REKAP_LION_${tgl}.xlsx`, xlsx: await keBase64(excelLion(s, m)), catatan: null };
}

export async function POST(request: Request) {
  // proxy.ts sudah membatasi /rekap untuk owner; dicek lagi di sini.
  if ((await ambilPeran()) !== "owner") return Response.json({ error: "Hanya owner yang bisa membuat rekap" }, { status: 403 });
  try {
    const form = await request.formData();
    const file = ambilFile(form, "file");
    if (!file) return Response.json({ error: "Pilih file Excel mentah dulu" }, { status: 400 });
    const jenis = form.get("jenis");
    if (jenis === "jnt") return Response.json(await rekapJnt(form, file));
    if (jenis === "lion") return Response.json(await rekapLion(file));
    return Response.json({ error: "Jenis rekap tidak dikenal" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Gagal membuat rekap" }, { status: 400 });
  }
}
