import { cookies } from "next/headers";
import { AdminThemeProvider } from "@/components/admin/theme";
import "../admin/admin.css";

export const metadata = { title: "Admin PIN — QuickTopUpGh", robots: { index: false, follow: false } };

export default async function PinLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("admin_theme")?.value === "light" ? "light" : "dark";
  return <AdminThemeProvider initial={theme}>{children}</AdminThemeProvider>;
}
