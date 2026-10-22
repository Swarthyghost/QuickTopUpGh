import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";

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

// Shared shell for the customer site (app/(site)) and the admin (app/admin).
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Saved choice from the site's theme switch; without one, CSS follows the device setting.
  const saved = (await cookies()).get("theme")?.value;
  const theme = saved === "dark" || saved === "light" ? saved : undefined;

  return (
    <html lang="en" className={jakarta.variable} data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}
