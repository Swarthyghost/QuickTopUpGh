import { redirect } from "next/navigation";
import { OrderHistory } from "@/components/OrderHistory";
import { SignOutButton } from "@/components/SignOutButton";
import { cedi } from "@/lib/catalog";
import { reconcileOpenOrders } from "@/lib/fulfil";
import { getViewer } from "@/lib/supabase/server";

export const metadata = { title: "My Profile — QuickTopUpGh" };

export default async function ProfilePage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/profile");
  await reconcileOpenOrders({ userId: viewer.id });

  return (
    <main className="page container">
      <section className="card profile-card">
        <div className="profile-card__avatar" aria-hidden="true">{viewer.username.slice(0, 1).toUpperCase()}</div>
        <div className="profile-card__info">
          <h1>{viewer.username}</h1>
          <p className="muted">{viewer.email}</p>
          <p className="muted">Wallet: <strong>{cedi(viewer.balance)}</strong></p>
        </div>
        <SignOutButton />
      </section>

      <div className="section__head section__head--left">
        <h2>My Order History</h2>
        <p>View and manage your order transactions.</p>
      </div>
      <OrderHistory />
    </main>
  );
}
