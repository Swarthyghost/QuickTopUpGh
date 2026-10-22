import Link from "next/link";
import { Icon, type IconName } from "./Icons";

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/buy#data", label: "Buy Data", icon: "signal" },
  { href: "/buy#airtime", label: "Buy Airtime", icon: "phone" },
  { href: "/utilities", label: "Utilities", icon: "bolt" },
  { href: "/results", label: "Results", icon: "cap" },
  { href: "/gift-cards", label: "Gift Cards", icon: "gift" },
  { href: "/wallet", label: "Wallet", icon: "wallet" },
  { href: "/profile", label: "My Orders", icon: "orders" },
];

export function QuickLinks({ title = "Quick Links" }: { title?: string }) {
  return (
    <section className="quick-links" aria-labelledby="quick-links-title">
      <h2 id="quick-links-title" className="block-title">{title}</h2>
      <div className="quick-links__grid">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="quick-link">
            <span className="quick-link__icon"><Icon name={l.icon} /></span>
            <span>{l.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
