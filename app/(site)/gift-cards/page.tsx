import { ComingSoonGrid } from "@/components/ComingSoonGrid";
import { getCategoryPage } from "@/lib/products";

export const metadata = { title: "Gift Cards — QuickTopUpGh" };

export default async function GiftCardsPage() {
  const { live, items } = await getCategoryPage("gift_cards");

  return (
    <main className="page container">
      <div className="section__head">
        <h1>Gift Cards</h1>
        <p>US gift cards for shopping, music and gaming.</p>
      </div>
      <ComingSoonGrid live={live} items={items} />
    </main>
  );
}
