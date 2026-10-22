import { ComingSoonGrid } from "@/components/ComingSoonGrid";

export const metadata = { title: "Gift Cards — QuickTopUpGh" };

export default function GiftCardsPage() {
  return (
    <main className="page container">
      <div className="section__head">
        <h1>Gift Cards</h1>
        <p>US gift cards for shopping, music and gaming.</p>
      </div>
      <ComingSoonGrid
        items={[
          { name: "Amazon", detail: "Amazon.com gift card.", icon: "gift", tag: "USA only" },
          { name: "iTunes", detail: "Apple / iTunes gift card.", icon: "gift", tag: "USA only" },
          { name: "PlayStation", detail: "PlayStation Store gift card.", icon: "gift", tag: "USA only" },
          { name: "Steam", detail: "Steam wallet gift card.", icon: "gift", tag: "USA only" },
        ]}
      />
    </main>
  );
}
