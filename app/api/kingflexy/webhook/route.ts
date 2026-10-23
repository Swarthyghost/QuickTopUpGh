import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { applySupplierStatus } from "@/lib/fulfil";
import { createAdminClient } from "@/lib/supabase/admin";

// KingFlexy posts here when an order reaches a final state. Each key has its own signing secret:
// the standard key's webhook covers data, the commission key's covers airtime.
const SECRETS = [process.env.KINGFLEXY_WEBHOOK_SECRET, process.env.KINGFLEXY_COMMISSION_WEBHOOK_SECRET].filter(Boolean) as string[];

function signedBy(raw: string, signature: string | null) {
  if (!signature) return false;
  return SECRETS.some((secret) => {
    const expected = createHmac("sha256", secret).update(raw).digest("hex");
    return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  });
}

export async function POST(request: Request) {
  if (!SECRETS.length) return new NextResponse(null, { status: 404 });

  const raw = await request.text();
  if (!signedBy(raw, request.headers.get("x-kft-signature"))) {
    console.warn("KingFlexy webhook rejected: bad signature (check the webhook secrets in Vercel)");
    return new NextResponse(null, { status: 401 });
  }

  const event = JSON.parse(raw) as { event?: string; product?: string; reference?: string; status?: string; detail?: { reason?: string } };
  if ((event.product !== "data" && event.product !== "airtime") || !event.reference) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const { data: order } = await createAdminClient()
    .from("orders").select("id")
    .eq("supplier", "kingflexy").eq("supplier_ref", `${event.product}:${event.reference}`)
    .maybeSingle();
  if (!order) {
    console.warn("KingFlexy webhook for an unknown order", event.product, event.reference);
    return NextResponse.json({ received: true, ignored: true });
  }

  // "refunded" means KingFlexy refunded our KingFlexy wallet; the customer still needs a refund from us.
  if (event.status === "completed") {
    await applySupplierStatus(order.id, "delivered", "Delivered (KingFlexy webhook)", event);
  } else if (event.status === "failed" || event.status === "refunded") {
    const why = event.detail?.reason ? `: ${event.detail.reason}` : "";
    await applySupplierStatus(order.id, "failed", `Failed at KingFlexy${why}`, event);
  }
  return NextResponse.json({ received: true });
}
