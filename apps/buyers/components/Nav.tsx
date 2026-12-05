"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icons";
import { LogoMark } from "./LogoMark";
import { NotificationBell } from "./NotificationBell";
import { useViewer } from "./Session";
import { ThemeToggle } from "./ThemeToggle";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/buy", label: "Data & Airtime", icon: "signal" },
  { href: "/utilities", label: "Utilities", icon: "bolt" },
  { href: "/results", label: "Results", icon: "cap" },
  { href: "/gift-cards", label: "Gift Cards", icon: "gift" },
  { href: "/wallet", label: "Wallet", icon: "wallet" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

// Top header: logo, desktop links, theme switch and account button.
export function Header() {
  const path = usePathname();
  const viewer = useViewer();

  return (
    <header className="header">
      <div className="container header__inner">
        <Link href="/" className="logo" aria-label="QuickTopUpGh home"><LogoMark className="logo__mark" /><span className="logo__text">Quick<span>TopUp</span>Gh</span></Link>

        <nav className="header__nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={isActive(path, n.href) ? "is-active" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="header__actions">
          <ThemeToggle />
          {viewer && <NotificationBell userId={viewer.id} />}
          <Link
            href={viewer ? "/profile" : "/login"}
            className="icon-btn header__account"
            aria-label={viewer ? "My profile and orders" : "Log in"}
          >
            <Icon name="user" size={20} />
          </Link>
        </div>
      </div>
    </header>
  );
}

// Floating bottom menu on phones.
export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="bottom-nav" aria-label="Main">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          className={`bottom-nav__item${isActive(path, n.href) ? " is-active" : ""}`}
          aria-current={isActive(path, n.href) ? "page" : undefined}
        >
          <span className="bottom-nav__icon"><Icon name={n.icon} size={21} /></span>
          <span className="bottom-nav__label">{n.label}</span>
        </Link>
      ))}
    </nav>
  );
}
