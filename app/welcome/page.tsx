import Link from "next/link";
import { redirect } from "next/navigation";
import { QuickLinks } from "@/components/QuickLinks";
import { getViewer } from "@/lib/supabase/server";

export const metadata = { title: "Welcome — QuickTopUpGh" };

// Shown after a new user taps the confirmation link in their sign-up email.
export default async function WelcomePage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");

  return (
    <main className="page container">
      <section className="card status-card welcome-card">
        <div className="status-card__icon is-ok" aria-hidden="true">✓</div>
        <h1>Welcome to QuickTopUpGh, {viewer.username}!</h1>
        <p>Your email is confirmed and your account is ready.</p>
        <p className="muted">Signed up as {viewer.email}</p>
        <div className="status-card__actions">
          <Link href="/buy#data" className="btn btn--primary">Buy Data</Link>
          <Link href="/buy#airtime" className="btn btn--outline">Buy Airtime</Link>
        </div>
      </section>

      <QuickLinks title="What would you like to do?" />
    </main>
  );
}
