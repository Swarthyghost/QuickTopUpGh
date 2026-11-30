import { ComingSoonGrid } from "@/components/ComingSoonGrid";
import { getCategoryPage } from "@/lib/products";

export const metadata = { title: "Utilities — QuickTopUpGh" };

export default async function UtilitiesPage() {
  const { live, items } = await getCategoryPage("utilities");

  return (
    <main className="page container">
      <div className="section__head">
        <h1>Utilities</h1>
        <p>Pay your TV subscriptions in one place. More services are on the way.</p>
      </div>
      <ComingSoonGrid live={live} items={items} />
    </main>
  );
}
