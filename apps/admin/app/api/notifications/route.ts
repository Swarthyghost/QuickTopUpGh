import { NextResponse } from "next/server";
import { requireStaffApi } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const staff = await requireStaffApi();
  if (staff instanceof NextResponse) return staff;

  const afterParam = new URL(request.url).searchParams.get("after");
  let after: number | null = null;
  if (afterParam !== null) {
    after = Number(afterParam);
    if (!Number.isSafeInteger(after) || after < 0) {
      return NextResponse.json({ error: "Invalid notification cursor." }, { status: 400 });
    }
  }

  let query = createAdminClient()
    .from("order_events")
    .select("id, order_id, created_at, message, order:orders!inner(id, phone, network, type, bundle, amount, reference, payment_method)")
    .eq("type", "payment_received");

  query = after === null
    ? query.order("id", { ascending: false }).limit(50)
    : query.gt("id", after).order("id", { ascending: true }).limit(50);

  const { data, error } = await query;
  if (error) {
    console.error("Could not load admin purchase notifications", error);
    return NextResponse.json({ error: "Could not load notifications." }, { status: 500 });
  }

  return NextResponse.json({ notifications: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
