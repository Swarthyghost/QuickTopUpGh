import { ComingSoonGrid } from "@/components/ComingSoonGrid";
import { getCategoryPage } from "@/lib/products";

export const metadata = { title: "Result Checkers — QuickTopUpGh" };

export default async function ResultsPage() {
  const { live, items } = await getCategoryPage("results");

  return (
    <main className="page container">
      <div className="section__head">
        <h1>Result Checkers</h1>
        <p>Buy WAEC, BECE and WASSCE result checker vouchers instantly.</p>
      </div>
      <ComingSoonGrid live={live} items={items} />
    </main>
  );
}
