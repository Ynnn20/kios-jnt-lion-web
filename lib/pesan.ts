// Ambil angka dari teks WA rekap (rekap_jnt.pesan / rekap_lion.pesan). Tabel rekap tidak punya kolom angka pemasukan,
// jadi satu-satunya sumber adalah teksnya. null = teksnya tidak memuat angka itu (mis. rekap susulan).
const ambil = (pesan: string, pola: RegExp) => {
  const m = pesan.match(pola);
  return m ? Number(m[1].replaceAll(".", "")) : null;
};

export const bacaJnt = (pesan: string) => ({
  pemasukan: ambil(pesan, /Pemasukan \(CB\): Rp([\d.]+)/),
  resi: ambil(pesan, /Resi hari ini: ([\d.]+)/),
});

export const bacaLion = (pesan: string) => ({
  pemasukan: ambil(pesan, /Komisi POS: Rp([\d.]+)/),
  resi: ambil(pesan, /STT aktif: ([\d.]+)/),
  modal: ambil(pesan, /Akumulasi minggu ini[^:\n]*: Rp([\d.]+)/),
  topup: /jadwal topup/i.test(pesan) ? "hari itu juga" : (pesan.match(/Topup berikutnya: ([^\n]+)/)?.[1] ?? null),
});

export type HariGrafik = { tanggal: string; jnt: number | null; lion: number | null };

// n hari kalender berurutan yang berakhir di tanggal `sampai`; hari tanpa rekap = null.
export function dataGrafik(
  sampai: string,
  jnt: Map<string, number | null>,
  lion: Map<string, number | null>,
  n = 7,
): HariGrafik[] {
  return Array.from({ length: n }, (_, i) => {
    const tanggal = new Date(Date.parse(sampai) - (n - 1 - i) * 864e5).toISOString().slice(0, 10);
    return { tanggal, jnt: jnt.get(tanggal) ?? null, lion: lion.get(tanggal) ?? null };
  });
}
