import Link from "next/link";
import { BottomNav, Header } from "@/components/Nav";
import { SessionProvider } from "@/components/Session";
import { ToastProvider } from "@/components/Toast";
import { getViewer } from "@/lib/supabase/server";
import "./globals.css";

// Customer site chrome: header, footer and the phone bottom menu.
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();

  return (
    <SessionProvider viewer={viewer}>
      <ToastProvider>
        <Header />
        {children}
        <footer className="footer">
          <div className="container footer__inner">
            <Link href="/" className="logo">Quick<span>TopUp</span>Gh</Link>
            <p>&copy; {new Date().getFullYear()} QuickTopUpGh. All rights reserved.</p>
          </div>
        </footer>
        <BottomNav />
      </ToastProvider>
    </SessionProvider>
  );
}
