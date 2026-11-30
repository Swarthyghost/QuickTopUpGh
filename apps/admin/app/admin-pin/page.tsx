import { redirect } from "next/navigation";
import { PinForm } from "@/components/admin/PinForm";
import { getStaffIdentity, hasValidPin } from "@/lib/admin/auth";
import { safeNext } from "@/lib/safe-next";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminPinPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const staff = await getStaffIdentity();
  const { next } = await searchParams;
  if (!staff) redirect(`/login?next=${encodeURIComponent("/admin")}`);
  if (await hasValidPin(staff)) redirect(safeNext(next ?? null, "/admin"));

  const { data: status } = await createAdminClient().rpc("staff_pin_status", { p_user: staff.id });
  return <PinForm mode={status === "not_set" ? "set" : "enter"} locked={status === "locked"} username={staff.username} next={next ?? null} />;
}
