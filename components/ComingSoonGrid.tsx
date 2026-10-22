import { Icon, type IconName } from "./Icons";

export type SoonItem = { name: string; detail: string; icon: IconName; tag?: string };

// "live" is set per category in admin → Products (settings table), no redeploy needed.
export function ComingSoonGrid({ items, live = false }: { items: SoonItem[]; live?: boolean }) {
  return (
    <div className="soon-grid">
      {items.map((item) => (
        <article key={item.name} className="card soon-card">
          <span className="soon-card__icon"><Icon name={item.icon} size={26} /></span>
          <div>
            <h3>{item.name}</h3>
            <p>{item.detail}</p>
          </div>
          <div className="soon-card__tags">
            {item.tag && <span className="soon-badge soon-badge--tag">{item.tag}</span>}
            <span className={`soon-badge${live ? " soon-badge--live" : ""}`}>{live ? "Available" : "Coming soon"}</span>
          </div>
        </article>
      ))}
    </div>
  );
}
