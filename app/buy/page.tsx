import { AirtimeForm } from "@/components/AirtimeForm";
import { DataForm } from "@/components/DataForm";

export const metadata = { title: "Data & Airtime — QuickTopUpGh" };

export default function BuyPage() {
  return (
    <main className="page">
      <section className="section" id="airtime">
        <div className="container">
          <div className="section__head">
            <h1>Buy Airtime</h1>
            <p>Pick a network, enter an amount, and top up instantly.</p>
          </div>
          <AirtimeForm />
        </div>
      </section>

      <section className="section section--alt" id="data">
        <div className="container">
          <div className="section__head">
            <h2>Buy Data</h2>
            <p>Pick a network, choose a bundle, and you&apos;re done. Non-expiry, instant delivery.</p>
          </div>
          <DataForm />
        </div>
      </section>
    </main>
  );
}
