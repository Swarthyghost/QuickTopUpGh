import { AirtimeForm } from "@/components/AirtimeForm";
import { DataForm } from "@/components/DataForm";
import { getStorefront } from "@/lib/products";

export const metadata = { title: "Data & Airtime — QuickTopUpGh" };

export default async function BuyPage() {
  const { bundles, networksOn, airtimeOn, airtimeInStock } = await getStorefront();

  return (
    <main className="page">
      <section className="section" id="data">
        <div className="container">
          <div className="section__head">
            <h1>Buy Data</h1>
            <p>Pick a network, choose a bundle, and you&apos;re done. Non-expiry, instant delivery.</p>
          </div>
          <DataForm bundlesByNetwork={bundles} networksOn={networksOn} />
        </div>
      </section>

      <section className="section section--alt" id="airtime">
        <div className="container">
          <div className="section__head">
            <h2>Buy Airtime</h2>
            <p>Pick a network, enter an amount, and top up instantly.</p>
          </div>
          <AirtimeForm networksOn={airtimeOn} inStock={airtimeInStock} />
        </div>
      </section>
    </main>
  );
}
