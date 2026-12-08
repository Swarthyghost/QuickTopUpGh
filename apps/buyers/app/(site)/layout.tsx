import Link from "next/link";
import { LogoMark } from "@/components/LogoMark";
import { BottomNav, Header } from "@/components/Nav";
import { SessionProvider } from "@/components/Session";
import { ToastProvider } from "@/components/Toast";
import { WhatsAppChannel } from "@/components/WhatsAppChannel";
import { getViewer } from "@/lib/supabase/server";
import "./globals.css";

// Customer site chrome: header, footer and the phone bottom menu.
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();

  return (
    <SessionProvider viewer={viewer}>
      <ToastProvider>
        <div className="site-shell">
          <Header />
          {children}
          <footer className="footer">
            <div className="container footer__inner">
              <Link href="/" className="logo" aria-label="QuickTopUpGh home"><LogoMark className="logo__mark" /><span className="logo__text">Quick<span>TopUp</span>Gh</span></Link>
              <p>&copy; {new Date().getFullYear()} QuickTopUpGh. All rights reserved.</p>
            </div>
          </footer>
          <BottomNav />
          <WhatsAppChannel />
        </div>
      </ToastProvider>
    </SessionProvider>
  );
}
