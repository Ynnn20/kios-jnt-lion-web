// Jadwal harian & denda dari SOP kios (lihat CLAUDE.md "Operasional kios").
const JADWAL = [
  { jam: "10:00", teks: "Kios buka · telat >10 menit denda Rp20rb" },
  { jam: "16:00", teks: "Bosspack Lion" },
  { jam: "20:01", teks: "Scan Pick Up" },
  { jam: "21:00", teks: "Closing kios" },
  { jam: "22:30", teks: "Batas dorong karung ke PDR" },
];

export default function Pengingat() {
  const sekarang = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const berikut = JADWAL.find((j) => j.jam > sekarang);
  return (
    <section className="pengingat" aria-label="Jadwal dan denda hari ini">
      <ul>
        {JADWAL.map((j) => (
          <li key={j.jam} className={j === berikut ? "berikut" : j.jam <= sekarang ? "lewat" : undefined}>
            <b>{j.jam}</b>
            <span>{j.teks}</span>
            {j === berikut && <span className="badge tunggu">berikutnya</span>}
          </li>
        ))}
      </ul>
      <p>⚠ Paket stuck di PU lebih dari 36 jam: denda Rp200rb.</p>
    </section>
  );
}
