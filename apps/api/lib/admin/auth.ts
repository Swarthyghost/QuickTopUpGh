import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { PIN_COOKIE, isValidPinToken } from "./pin";

export type StaffRole = "support" | "owner";
export type Staff = { id: string; email: string; username: string; role: StaffRole };

// Reads the signed-in user's role from the database (never from the client). Does not check the PIN;
// only the PIN screen should use this directly.
export async function getStaffIdentity(): Promise<Staff | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await createAdminClient()
    .from("profiles").select("username, role").eq("id", user.id).single();
  if (profile?.role !== "support" && profile?.role !== "owner") return null;
  return { id: user.id, email: user.email ?? "", username: profile.username, role: profile.role };
}

export async function hasValidPin(staff: Staff) {
  return isValidPinToken((await cookies()).get(PIN_COOKIE)?.value, staff.id);
}

// Staff who have also entered their admin PIN on this device (valid 12 hours).
export async function getStaff(): Promise<Staff | null> {
  const staff = await getStaffIdentity();
  if (!staff || !(await hasValidPin(staff))) return null;
  return staff;
}

const allowed = (staff: Staff | null, need: StaffRole) =>
  !!staff && (need === "support" || staff.role === "owner");

// For admin pages: customers go home, staff without a valid PIN go to the PIN screen.
export async function requireStaffPage(need: StaffRole = "support"): Promise<Staff> {
  const identity = await getStaffIdentity();
  if (!identity) redirect("/");
  if (!(await hasValidPin(identity))) redirect("/admin-pin");
  if (!allowed(identity, need)) redirect("/admin");
  return identity;
}

export class Forbidden extends Error {}

// For server actions: throws unless the caller has the role.
export async function requireStaff(need: StaffRole = "support"): Promise<Staff> {
  const staff = await getStaff();
  if (!allowed(staff, need)) throw new Forbidden(need === "owner" ? "Only the owner can do this." : "Staff only.");
  return staff!;
}

// For route handlers: returns the staff member, or a 403 response to send back.
export async function requireStaffApi(need: StaffRole = "support"): Promise<Staff | NextResponse> {
  const staff = await getStaff();
  if (!allowed(staff, need)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return staff!;
}

export async function audit(entry: {
  admin: Staff;
  action: string;
  entity: string;
  entityId: string;
  reason?: string | null;
  before?: unknown;
  after?: unknown;
}) {
  await createAdminClient().from("admin_audit_log").insert({
    admin_id: entry.admin.id,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId,
    reason: entry.reason ?? null,
    before: entry.before ?? null,
    after: entry.after ?? null,
  });
}
