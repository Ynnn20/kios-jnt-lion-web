import FormRekap from "./form";

export const metadata = { title: "Rekap manual · Kios J&T & Lion" };

// Owner saja (diatur bolehBuka di lib/auth.ts).
export default function Rekap() {
  return (
    <>
      <h1>Rekap Manual</h1>
      <p className="sub">
        Upload Excel mentah, klik Rekap → teks WA + Excel rekap. Aturan hitung sama dengan rekap otomatis malam. Hasil hanya diunduh,
        tidak disimpan ke database.
      </p>
      <FormRekap />
    </>
  );
}
