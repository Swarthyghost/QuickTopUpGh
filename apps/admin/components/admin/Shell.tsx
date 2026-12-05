"use client";

import { AlertTriangle, LayoutDashboard, Lock, Menu, Moon, Package, PanelLeftClose, PanelLeftOpen, Receipt, Search, Sun, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { lockAdmin } from "@/app/admin-pin/actions";
import type { Staff } from "@/lib/admin/auth";
import { LogoMark } from "@/components/LogoMark";
import { NotificationBell } from "./NotificationBell";
import { useAdminTheme } from "./theme";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "./ui/cn";
import { Dialog, DialogTrigger, SheetContent } from "./ui/dialog";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: Receipt },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/wallets", label: "Wallets", icon: Wallet },
];

function NavLinks({ attention, collapsed, onNavigate }: { attention: number; collapsed?: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <nav className="flex flex-col gap-1 p-3" aria-label="Admin">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={cn(
            "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            active(href) && "bg-primary/15 text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <Icon className={cn("size-[18px] shrink-0", active(href) && "text-primary")} />
          {!collapsed && <span>{label}</span>}
        </Link>
      ))}
      <Link
        href="/admin/orders?tab=attention"
        onClick={onNavigate}
        title={collapsed ? "Needs attention" : undefined}
        className={cn(
          "mt-2 flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
          collapsed && "justify-center px-0",
        )}
      >
        <span className="relative">
          <AlertTriangle className="size-[18px] text-warning" />
          {collapsed && attention > 0 && <span className="absolute -right-1.5 -top-1.5 size-2.5 rounded-full bg-danger" />}
        </span>
        {!collapsed && <span className="flex-1">Needs attention</span>}
        {!collapsed && attention > 0 && <Badge tone="red">{attention}</Badge>}
      </Link>
    </nav>
  );
}

function Logo({ short }: { short?: boolean }) {
  return (
    <Link href="/admin" className="flex h-16 items-center gap-2 px-5 font-extrabold tracking-tight">
      <LogoMark size={32} className="shrink-0 rounded-[9px] ring-1 ring-border" />
      {!short && (
        <span>Quick<span className="text-primary">TopUp</span>Gh <span className="ml-1 text-xs font-semibold text-muted-foreground">Admin</span></span>
      )}
    </Link>
  );
}

export function AdminShell({ staff, attention, initialCollapsed, children }: {
  staff: Staff; attention: number; initialCollapsed: boolean; children: ReactNode;
}) {
  const { theme, toggle } = useAdminTheme();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `admin_sidebar=${next ? "collapsed" : "open"}; path=/admin; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-card transition-[width] lg:flex", collapsed ? "w-[72px]" : "w-60")}>
        <Logo short={collapsed} />
        <NavLinks attention={attention} collapsed={collapsed} />
        <div className="mt-auto p-3">
          <Button variant="ghost" size="sm" className="w-full" onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <PanelLeftOpen /> : <><PanelLeftClose /> Collapse</>}
          </Button>
          {!collapsed && <Link href="/" className="mt-1 block rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-muted">← Back to site</Link>}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu"><Menu /></Button>
            </DialogTrigger>
            <SheetContent title="Admin menu">
              <Logo />
              <NavLinks attention={attention} onNavigate={() => setMenuOpen(false)} />
              <Link href="/" className="mx-3 block rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-muted">← Back to site</Link>
            </SheetContent>
          </Dialog>

          <form
            className="admin-header__search relative min-w-0 max-w-md flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q")?.toString().trim();
              router.push(q ? `/admin/orders?q=${encodeURIComponent(q)}` : "/admin/orders");
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              type="search"
              placeholder="Search phone, order ID, reference…"
              className="h-9 min-w-0 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </form>

          <div className="admin-header__actions ml-auto flex shrink-0 items-center gap-2">
            <NotificationBell staffId={staff.id} />
            <Button
              variant="ghost" size="icon" aria-label="Lock admin" title="Lock admin (asks for your PIN again)"
              onClick={async () => { await lockAdmin(); router.push("/admin-pin"); }}
            >
              <Lock />
            </Button>
            <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle light and dark mode">
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <Badge tone={staff.role === "owner" ? "yellow" : "blue"} className="hidden capitalize sm:inline-flex">{staff.role}</Badge>
            <span className="admin-header__avatar grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground" title={staff.email}>
              {staff.username.slice(0, 1).toUpperCase()}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
      <Toaster theme={theme} position="top-center" richColors closeButton />
    </div>
  );
}
