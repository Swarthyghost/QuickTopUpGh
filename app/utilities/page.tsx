import { ComingSoonGrid } from "@/components/ComingSoonGrid";

export const metadata = { title: "Utilities — QuickTopUpGh" };

export default function UtilitiesPage() {
  return (
    <main className="page container">
      <div className="section__head">
        <h1>Utilities</h1>
        <p>Pay your TV subscriptions in one place. More services are on the way.</p>
      </div>
      <ComingSoonGrid
        items={[
          { name: "DStv", detail: "Renew or change your DStv package.", icon: "tv" },
          { name: "GOtv", detail: "Renew or change your GOtv package.", icon: "tv" },
          { name: "StarTimes", detail: "Top up your StarTimes subscription.", icon: "tv" },
          { name: "More utilities", detail: "Electricity, water and more, soon.", icon: "bolt" },
        ]}
      />
    </main>
  );
}
