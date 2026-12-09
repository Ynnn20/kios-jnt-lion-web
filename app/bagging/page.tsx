import FormBagging from "./form";

export default function Bagging() {
  return (
    <>
      <h1>Cek Bagging J&T</h1>
      <p className="sub">Setelah scan bagging, unggah data dari JMS untuk memastikan tidak ada paket yang terlewat.</p>
      <FormBagging />
    </>
  );
}
