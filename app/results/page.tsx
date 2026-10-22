import { ComingSoonGrid } from "@/components/ComingSoonGrid";

export const metadata = { title: "Result Checkers — QuickTopUpGh" };

export default function ResultsPage() {
  return (
    <main className="page container">
      <div className="section__head">
        <h1>Result Checkers</h1>
        <p>Buy WAEC, BECE and WASSCE result checker vouchers instantly.</p>
      </div>
      <ComingSoonGrid
        items={[
          { name: "WAEC", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
          { name: "BECE", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
          { name: "WASSCE", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
        ]}
      />
    </main>
  );
}
