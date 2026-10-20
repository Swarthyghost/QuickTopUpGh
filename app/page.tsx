import Image from "next/image";
import { AirtimeForm } from "@/components/AirtimeForm";
import { DataForm } from "@/components/DataForm";
import { Navbar } from "@/components/Navbar";
import { ToastProvider } from "@/components/Toast";
import heroImg from "@/public/assets/hero.jpg";

const PERKS = [
  { icon: "∞", label: "Non-expiry" },
  { icon: "⚡", label: "Instant delivery" },
  { icon: "🔒", label: "Secure payment" },
  { icon: "✓", label: "No hidden fees" },
];

export default function Home() {
  return (
    <ToastProvider>
      <Navbar />

      <section className="hero">
        <div className="hero__bg" aria-hidden="true">
          <Image src={heroImg} alt="" fill priority placeholder="blur" sizes="100vw" />
        </div>
        <div className="container hero__content">
          <h1 className="hero__title">Pocket-Friendly <span>Data</span></h1>
          <p className="hero__subtitle">Quick data delivery at unbeatable price.</p>
          <div className="hero__cta">
            <a href="#data" className="btn btn--primary">Buy Data</a>
            <a href="#airtime" className="btn btn--ghost">Buy Airtime</a>
          </div>
        </div>
      </section>

      <section className="intro">
        <div className="container">
          <h2 className="intro__title">Buy Airtime and Data Bundles at the best prices</h2>
          <p className="intro__networks">MTN, Telecel &amp; AirtelTigo Data Bundles.</p>
          <ul className="intro__perks">
            {PERKS.map((p) => (
              <li key={p.label}><span className="perk-icon">{p.icon}</span>{p.label}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" id="airtime">
        <div className="container">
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

      <footer className="footer">
        <div className="container footer__inner">
          <a href="#" className="logo">Quick<span>TopUp</span>Gh</a>
          <p>&copy; {new Date().getFullYear()} QuickTopUpGh. All rights reserved.</p>
        </div>
      </footer>
    </ToastProvider>
  );
}
