import type { OtherItem } from "@/lib/other-products";
import { Icon } from "./Icons";

export type SoonItem = OtherItem & { outOfStock?: boolean };

// "live" is set per category, and "out of stock" per item, in admin → Products (settings table), no redeploy needed.
export function ComingSoonGrid({ items, live = false }: { items: SoonItem[]; live?: boolean }) {
  return (
    <div className="soon-grid">
      {items.map((item) => (
        <article key={item.name} className={`card soon-card${item.outOfStock ? " soon-card--out" : ""}`}>
          <span className="soon-card__icon"><Icon name={item.icon} size={26} /></span>
          <div>
            <h3>{item.name}</h3>
            <p>{item.detail}</p>
          </div>
          <div className="soon-card__tags">
            {item.tag && <span className="soon-badge soon-badge--tag">{item.tag}</span>}
            {item.outOfStock
              ? <span className="soon-badge soon-badge--out">Out of stock</span>
              : <span className={`soon-badge${live ? " soon-badge--live" : ""}`}>{live ? "Available" : "Coming soon"}</span>}
          </div>
        </article>
      ))}
    </div>
  );
}
