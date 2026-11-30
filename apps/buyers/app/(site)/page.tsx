import Link from "next/link";
import { HeroSlider } from "@/components/HeroSlider";
import { Icon, type IconName } from "@/components/Icons";
import { QuickLinks } from "@/components/QuickLinks";
import { cedi } from "@/lib/catalog";
import { getViewer } from "@/lib/supabase/server";

const PERKS: { icon: IconName; label: string }[] = [
  { icon: "bolt", label: "Instant delivery" },
  { icon: "shieldCheck", label: "Secure payment" },
  { icon: "check", label: "No hidden fees" },
];

const today = () =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Accra",
  }).format(new Date());

export default async function Home() {
  const viewer = await getViewer();

  return (
    <main className="page container">
      <section className="welcome">
        <div>
          <p className="welcome__date">{today()}</p>
          <h1 className="welcome__title">
            {viewer ? <>Welcome back, <span>{viewer.username}</span></> : <>Welcome to <span>QuickTopUpGh</span></>}
          </h1>
        </div>
        {viewer ? (
          <Link href="/wallet" className="welcome__balance">
            <span>Wallet</span>
            <strong>{cedi(viewer.balance)}</strong>
          </Link>
        ) : (
          <div className="welcome__auth">
            <Link href="/login" className="btn btn--primary btn--sm">Log in</Link>
            <Link href="/signup" className="btn btn--outline btn--sm">Sign up</Link>
          </div>
        )}
      </section>

      <HeroSlider />

      <section className="intro">
        <h2 className="intro__title">Buy Airtime and Data Bundles at the best prices</h2>
        <p className="intro__networks">MTN, Telecel &amp; AirtelTigo Data Bundles.</p>
        <ul className="intro__perks">
          {PERKS.map((p) => (
            <li key={p.label}><span className="perk-icon"><Icon name={p.icon} size={16} /></span>{p.label}</li>
          ))}
        </ul>
      </section>

      <QuickLinks />
    </main>
  );
}
