import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.quicktopupgh.com"),
  title: "QuickTopUpGh — Pocket-Friendly Data & Airtime in Ghana",
  description:
    "Buy MTN, Telecel and AirtelTigo airtime and data bundles at the best prices. Non-expiry, instant delivery, secure payment. No hidden fees.",
  openGraph: {
    title: "QuickTopUpGh — Pocket-Friendly Data",
    description: "Quick data delivery at unbeatable price.",
    images: ["/assets/hero.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#111318",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body>{children}</body>
    </html>
  );
}
