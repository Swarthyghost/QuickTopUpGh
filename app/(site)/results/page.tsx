import { ComingSoonGrid } from "@/components/ComingSoonGrid";
import { getCategoryState } from "@/lib/products";

export const metadata = { title: "Result Checkers — QuickTopUpGh" };

export default async function ResultsPage() {
  const live = (await getCategoryState("results")) === "live";

  return (
    <main className="page container">
      <div className="section__head">
        <h1>Result Checkers</h1>
        <p>Buy WAEC, BECE and WASSCE result checker vouchers instantly.</p>
      </div>
      <ComingSoonGrid
        live={live}
        items={[
          { name: "WAEC", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
          { name: "BECE", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
          { name: "WASSCE", detail: "Result checker voucher (serial + PIN).", icon: "cap" },
        ]}
      />
    </main>
  );
}
