import { cookies } from "next/headers";
import { AdminShell } from "@/components/admin/Shell";
import { AdminThemeProvider } from "@/components/admin/theme";
import { requireStaffPage } from "@/lib/admin/auth";
import { needsAttentionCount } from "@/lib/admin/orders";
import "./admin.css";

export const metadata = { title: "Admin — QuickTopUpGh", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaffPage();
  const jar = await cookies();
  const theme = jar.get("admin_theme")?.value === "light" ? "light" : "dark";
  const collapsed = jar.get("admin_sidebar")?.value === "collapsed";
  const attention = await needsAttentionCount();

  return (
    <AdminThemeProvider initial={theme}>
      <AdminShell staff={staff} attention={attention} initialCollapsed={collapsed}>{children}</AdminShell>
    </AdminThemeProvider>
  );
}
